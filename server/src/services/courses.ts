// The modules and lessons (pages) of a creator's course: the creator writes them, buyers open them with
// the private link from their purchase, everyone else with their account (learning.ts), and anyone can
// open the ones marked as a free preview.
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, max, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { courseLessons, courseModules, courseProgress, learnerProgress, orders, productFiles, products, stores, type CourseLesson, type Product } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { groupBy } from "../lib/group.js";
import { BUCKETS, removeObjects } from "../lib/storage.js";
import { parseQuiz, type LessonInput } from "../lib/lesson.js";
import { getOwnedProduct } from "./products.js";
import { requireTeaching } from "./teaching.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const MAX_LESSONS = 200;
export const MAX_MODULES = 40;

// Pages outside any module come first, then each module's pages. Pages of the same chapter stay together,
// where the first of them stands, even when one was added later.
const chapterStarts = sql`(select min(o.position) from course_lessons o where o.product_id = "course_lessons"."product_id" and o.module_id is not distinct from "course_lessons"."module_id"
  and coalesce(o.chapter, o.id::text) = coalesce("course_lessons"."chapter", "course_lessons"."id"::text)) asc`;
const lessonOrder = [sql`(select m.position from course_modules m where m.id = "course_lessons"."module_id") asc nulls first`, chapterStarts, asc(courseLessons.position), asc(courseLessons.createdAt)] as const;
const published = isNotNull(courseLessons.publishedAt);
const outline = {
  id: courseLessons.id, title: courseLessons.title, chapter: courseLessons.chapter, freePreview: courseLessons.freePreview,
  module: sql<string | null>`(select m.title from course_modules m where m.id = "course_lessons"."module_id")`,
  hasVideo: sql<boolean>`${courseLessons.videoUrl} is not null`, hasQuiz: sql<boolean>`${courseLessons.quiz} <> ''`,
};
const notFound = () => new HttpError(404, "Page not found", "not_found");

/** A lesson as a student reads it */
const forReading = (l: CourseLesson) => ({ id: l.id, title: l.title, body: l.body, videoUrl: l.videoUrl, quiz: parseQuiz(l.quiz).questions });

const lessonFiles = (lessonId: string) =>
  db
    .select({ id: productFiles.id, fileName: productFiles.fileName, sizeBytes: productFiles.sizeBytes })
    .from(productFiles)
    .where(and(eq(productFiles.lessonId, lessonId), eq(productFiles.isActive, true)))
    .orderBy(asc(productFiles.createdAt));

// ---------- The creator ----------

export const modulesOf = (productId: string) =>
  db.select({ id: courseModules.id, title: courseModules.title }).from(courseModules).where(eq(courseModules.productId, productId)).orderBy(asc(courseModules.position), asc(courseModules.createdAt));

/** Every lesson, hidden ones too, and how many students have finished each */
export function lessonsForOwner(productId: string) {
  return db
    .select({
      ...outline, moduleId: courseLessons.moduleId, publishedAt: courseLessons.publishedAt,
      finished: sql<number>`(select count(*) from course_progress p where p.lesson_id = "course_lessons"."id") + (select count(*) from learner_progress p where p.lesson_id = "course_lessons"."id")`.mapWith(Number),
    })
    .from(courseLessons)
    .where(eq(courseLessons.productId, productId))
    .orderBy(...lessonOrder);
}

async function ownedCourse(ownerId: string, productId: string) {
  const product = await getOwnedProduct(ownerId, productId);
  if (product.kind !== "course") throw new HttpError(409, "Only a course has pages", "not_a_course");
  return product;
}

/** Looking is always allowed, on Pro or not. */
export async function getOwnLesson(ownerId: string, productId: string, lessonId: string) {
  await ownedCourse(ownerId, productId);
  const [lesson] = await db.select().from(courseLessons).where(and(eq(courseLessons.id, lessonId), eq(courseLessons.productId, productId)));
  if (!lesson) throw notFound();
  return { ...lesson, questions: parseQuiz(lesson.quiz).questions, files: await lessonFiles(lesson.id) };
}

/** Runs a change with the course locked, so two at once can't clash over places or the last lesson. */
async function changeCourse<T>(ownerId: string, productId: string, change: (tx: Tx, product: Product) => Promise<T>) {
  const product = await ownedCourse(ownerId, productId);
  await requireTeaching(ownerId);
  return db.transaction(async (tx) => {
    await tx.select({ id: products.id }).from(products).where(eq(products.id, productId)).for("update");
    return change(tx, product);
  });
}

type CourseLessonInput = LessonInput & { freePreview: boolean; moduleId: string | null };

async function assertModule(tx: Tx, productId: string, moduleId: string | null) {
  if (moduleId === null) return;
  const [found] = await tx.select({ id: courseModules.id }).from(courseModules).where(and(eq(courseModules.id, moduleId), eq(courseModules.productId, productId)));
  if (!found) throw new HttpError(404, "Module not found", "not_found");
}

const lastPosition = async (tx: Tx, productId: string) =>
  (await tx.select({ n: count(), last: max(courseLessons.position) }).from(courseLessons).where(eq(courseLessons.productId, productId)))[0];

export function createLesson(ownerId: string, productId: string, { published: live, ...input }: CourseLessonInput) {
  return changeCourse(ownerId, productId, async (tx) => {
    await assertModule(tx, productId, input.moduleId);
    const now = await lastPosition(tx, productId);
    if ((now?.n ?? 0) >= MAX_LESSONS) throw new HttpError(400, `A course can have up to ${MAX_LESSONS} pages`, "too_many_lessons");
    const [lesson] = await tx
      .insert(courseLessons)
      .values({ ...input, productId, position: (now?.last ?? 0) + 1, publishedAt: live ? new Date() : null })
      .returning();
    return lesson!;
  });
}

/** Students paid for the lessons they can see, so those can be improved but not taken away. */
async function assertCanGo(tx: Tx, product: Product, lesson: CourseLesson) {
  if (!lesson.publishedAt) return;
  const [bought] = await tx.select({ n: count() }).from(orders).where(eq(orders.productId, product.id));
  if (bought?.n) {
    throw new HttpError(409, "People have bought this course or started paying for it, so its published pages stay. You can still change what's in this one.", "has_students");
  }
  const [others] = await tx.select({ n: count() }).from(courseLessons).where(and(eq(courseLessons.productId, product.id), published));
  if (product.status === "published" && (others?.n ?? 0) <= 1) {
    throw new HttpError(409, "This is the course's only published page. Publish another one first, or unpublish the course.", "last_lesson");
  }
}

async function lessonIn(tx: Tx, productId: string, lessonId: string) {
  const [lesson] = await tx.select().from(courseLessons).where(and(eq(courseLessons.id, lessonId), eq(courseLessons.productId, productId)));
  if (!lesson) throw notFound();
  return lesson;
}

export function updateLesson(ownerId: string, productId: string, lessonId: string, { published: live, ...input }: CourseLessonInput) {
  return changeCourse(ownerId, productId, async (tx, product) => {
    const before = await lessonIn(tx, productId, lessonId);
    if (!live) await assertCanGo(tx, product, before);
    await assertModule(tx, productId, input.moduleId);
    // Moved to another module: it goes to the end of it
    const position = input.moduleId === before.moduleId ? before.position : ((await lastPosition(tx, productId))?.last ?? 0) + 1;
    const [lesson] = await tx
      .update(courseLessons)
      .set({ ...input, position, publishedAt: live ? (before.publishedAt ?? new Date()) : null })
      .where(eq(courseLessons.id, lessonId))
      .returning();
    return lesson!;
  });
}

export async function deleteLesson(ownerId: string, productId: string, lessonId: string) {
  const files = await changeCourse(ownerId, productId, async (tx, product) => {
    await assertCanGo(tx, product, await lessonIn(tx, productId, lessonId));
    const files = await tx.select({ path: productFiles.storagePath }).from(productFiles).where(eq(productFiles.lessonId, lessonId));
    await tx.delete(courseLessons).where(eq(courseLessons.id, lessonId)); // its files' rows go with it
    return files;
  });
  await removeObjects(BUCKETS.files, files.map((f) => f.path));
}

/** The pages of one part of a course (a module, or the pages outside any), as the blocks they're shown in: each chapter, and each page without one */
async function blocksIn(tx: Tx, productId: string, moduleId: string | null) {
  const pages = await tx.select({ id: courseLessons.id, chapter: courseLessons.chapter, position: courseLessons.position }).from(courseLessons)
    .where(and(eq(courseLessons.productId, productId), moduleId ? eq(courseLessons.moduleId, moduleId) : isNull(courseLessons.moduleId))).orderBy(...lessonOrder);
  return groupBy(pages, (p) => p.chapter ?? p.id);
}

/** Gives the pages these blocks hold their old places in the new order */
async function reorder(tx: Tx, blocks: { id: string; position: number }[][]) {
  const pages = blocks.flat();
  const places = pages.map((p) => p.position).sort((a, b) => a - b);
  for (const [i, page] of pages.entries()) if (page.position !== places[i]) await tx.update(courseLessons).set({ position: places[i]! }).where(eq(courseLessons.id, page.id));
}

function swap<T>(list: T[], at: number, direction: "up" | "down") {
  const to = at + (direction === "up" ? -1 : 1);
  if (at < 0 || to < 0 || to >= list.length) return false;
  [list[at], list[to]] = [list[to]!, list[at]!];
  return true;
}

/** Up or down one place in its chapter, or past the chapter or page next to it when it isn't in one. At the end it does nothing. */
export function moveLesson(ownerId: string, productId: string, lessonId: string, direction: "up" | "down") {
  return changeCourse(ownerId, productId, async (tx) => {
    const lesson = await lessonIn(tx, productId, lessonId);
    const blocks = await blocksIn(tx, productId, lesson.moduleId);
    const at = blocks.findIndex((b) => b.some((p) => p.id === lessonId));
    if (lesson.chapter ? swap(blocks[at]!, blocks[at]!.findIndex((p) => p.id === lessonId), direction) : swap(blocks, at, direction)) await reorder(tx, blocks);
  });
}

type Chapter = { moduleId: string | null; chapter: string };

async function chapterIn(tx: Tx, productId: string, { moduleId, chapter }: Chapter) {
  const blocks = await blocksIn(tx, productId, moduleId);
  const at = blocks.findIndex((b) => b[0]!.chapter === chapter);
  if (at < 0) throw new HttpError(404, "Chapter not found", "not_found");
  return { blocks, at };
}

export function moveChapter(ownerId: string, productId: string, chapter: Chapter, direction: "up" | "down") {
  return changeCourse(ownerId, productId, async (tx) => {
    const { blocks, at } = await chapterIn(tx, productId, chapter);
    if (swap(blocks, at, direction)) await reorder(tx, blocks);
  });
}

/** title null: takes the chapter away and leaves its pages */
export function renameChapter(ownerId: string, productId: string, chapter: Chapter, title: string | null) {
  return changeCourse(ownerId, productId, async (tx) => {
    const { blocks, at } = await chapterIn(tx, productId, chapter);
    await tx.update(courseLessons).set({ chapter: title }).where(inArray(courseLessons.id, blocks[at]!.map((p) => p.id)));
  });
}

export function createModule(ownerId: string, productId: string, title: string) {
  return changeCourse(ownerId, productId, async (tx) => {
    const [now] = await tx.select({ n: count(), last: max(courseModules.position) }).from(courseModules).where(eq(courseModules.productId, productId));
    if ((now?.n ?? 0) >= MAX_MODULES) throw new HttpError(400, `A course can have up to ${MAX_MODULES} modules`, "too_many_modules");
    const [module] = await tx.insert(courseModules).values({ productId, title, position: (now?.last ?? 0) + 1 }).returning();
    return module!;
  });
}

const inModule = (productId: string, moduleId: string) => and(eq(courseModules.id, moduleId), eq(courseModules.productId, productId));
const noModule = () => new HttpError(404, "Module not found", "not_found");

export function renameModule(ownerId: string, productId: string, moduleId: string, title: string) {
  return changeCourse(ownerId, productId, async (tx) => {
    const [module] = await tx.update(courseModules).set({ title }).where(inModule(productId, moduleId)).returning();
    if (!module) throw noModule();
    return module;
  });
}

/** Only the module goes. Its pages stay in the course, so one click can't lose anyone's work. */
export function deleteModule(ownerId: string, productId: string, moduleId: string) {
  return changeCourse(ownerId, productId, async (tx) => {
    const [module] = await tx.delete(courseModules).where(inModule(productId, moduleId)).returning();
    if (!module) throw noModule();
  });
}

export function moveModule(ownerId: string, productId: string, moduleId: string, direction: "up" | "down") {
  return changeCourse(ownerId, productId, async (tx) => {
    const list = await tx.select().from(courseModules).where(eq(courseModules.productId, productId)).orderBy(asc(courseModules.position), asc(courseModules.createdAt));
    const at = list.findIndex((m) => m.id === moduleId);
    if (at < 0) throw noModule();
    const module = list[at]!;
    const other = list[at + (direction === "up" ? -1 : 1)];
    if (!other) return;
    await tx.update(courseModules).set({ position: other.position }).where(eq(courseModules.id, module.id));
    await tx.update(courseModules).set({ position: module.position }).where(eq(courseModules.id, other.id));
  });
}

// ---------- Students and visitors ----------
// A buyer's progress is kept with their order, everyone else's with their account
export type Student = { orderId: string } | { userId: string };

/** The published lessons, for the course's public page: titles only */
export function publicOutline(productId: string) {
  return db.select(outline).from(courseLessons).where(and(eq(courseLessons.productId, productId), published)).orderBy(...lessonOrder);
}

/** The same with what this student has finished */
export async function studentOutline(productId: string, student: Student) {
  const progress = "orderId" in student ? courseProgress : learnerProgress;
  const theirs = "orderId" in student ? eq(courseProgress.orderId, student.orderId) : eq(learnerProgress.userId, student.userId);
  const rows = await db
    .select({ ...outline, doneAt: progress.doneAt })
    .from(courseLessons)
    .leftJoin(progress, and(eq(progress.lessonId, courseLessons.id), theirs))
    .where(and(eq(courseLessons.productId, productId), published))
    .orderBy(...lessonOrder);
  return rows.map(({ doneAt, freePreview: _, ...l }) => ({ ...l, done: doneAt !== null }));
}

export async function readLesson(productId: string, lessonId: string) {
  const [lesson] = await db.select().from(courseLessons).where(and(eq(courseLessons.id, lessonId), eq(courseLessons.productId, productId), published));
  if (!lesson) throw notFound();
  return { ...forReading(lesson), files: await lessonFiles(lesson.id) };
}

export async function markLesson(productId: string, student: Student, lessonId: string, done: boolean) {
  await readLesson(productId, lessonId); // it has to be in the course they can open
  if ("orderId" in student) {
    if (done) await db.insert(courseProgress).values({ ...student, lessonId }).onConflictDoNothing();
    else await db.delete(courseProgress).where(and(eq(courseProgress.orderId, student.orderId), eq(courseProgress.lessonId, lessonId)));
  } else if (done) await db.insert(learnerProgress).values({ ...student, lessonId }).onConflictDoNothing();
  else await db.delete(learnerProgress).where(and(eq(learnerProgress.userId, student.userId), eq(learnerProgress.lessonId, lessonId)));
}

/** A course's files a student may download: its own, and those on published pages */
export const courseFile = or(isNull(productFiles.lessonId), sql`exists (select 1 from course_lessons cl where cl.id = ${productFiles.lessonId} and cl.published_at is not null)`)!;

/** A free preview lesson from a course that's on sale */
export async function readPreview(storeSlug: string, productSlug: string, lessonId: string) {
  const [row] = await db
    .select({ lesson: courseLessons, product: { title: products.title, slug: products.slug, price: products.price, courseAccess: products.courseAccess }, store: { name: stores.name, slug: stores.slug } })
    .from(courseLessons)
    .innerJoin(products, eq(courseLessons.productId, products.id))
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(
      eq(courseLessons.id, lessonId), published, eq(courseLessons.freePreview, true),
      eq(products.slug, productSlug), eq(products.status, "published"), isNull(products.blockedAt), eq(stores.slug, storeSlug), isNull(stores.heldAt),
    ));
  if (!row) throw notFound();
  return { ...row, lesson: forReading(row.lesson) };
}
