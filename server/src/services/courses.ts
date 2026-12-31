// The lessons of a creator's course: the creator writes them, students open them with the private link
// from their purchase, and anyone can open the ones marked as a free preview.
import { and, asc, count, desc, eq, gt, isNotNull, isNull, lt, max, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { courseLessons, courseProgress, orders, products, stores, type CourseLesson, type Product } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { parseQuiz, type LessonInput } from "../lib/lesson.js";
import { getOwnedProduct } from "./products.js";
import { requireTeaching } from "./teaching.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const MAX_LESSONS = 200;

const lessonOrder = [asc(courseLessons.position), asc(courseLessons.createdAt)] as const;
const published = isNotNull(courseLessons.publishedAt);
const outline = {
  id: courseLessons.id, title: courseLessons.title, chapter: courseLessons.chapter, freePreview: courseLessons.freePreview,
  hasVideo: sql<boolean>`${courseLessons.videoUrl} is not null`, hasQuiz: sql<boolean>`${courseLessons.quiz} <> ''`,
};
const notFound = () => new HttpError(404, "Lesson not found", "not_found");

/** A lesson as a student reads it */
const forReading = (l: CourseLesson) => ({ id: l.id, title: l.title, body: l.body, videoUrl: l.videoUrl, quiz: parseQuiz(l.quiz).questions });

// ---------- The creator ----------

/** Every lesson, hidden ones too, and how many students have finished each */
export function lessonsForOwner(productId: string) {
  return db
    .select({
      ...outline, publishedAt: courseLessons.publishedAt,
      finished: sql<number>`(select count(*) from course_progress p where p.lesson_id = "course_lessons"."id")`.mapWith(Number),
    })
    .from(courseLessons)
    .where(eq(courseLessons.productId, productId))
    .orderBy(...lessonOrder);
}

async function ownedCourse(ownerId: string, productId: string) {
  const product = await getOwnedProduct(ownerId, productId);
  if (product.kind !== "course") throw new HttpError(409, "Only a course has lessons", "not_a_course");
  return product;
}

/** Looking is always allowed, on Pro or not. */
export async function getOwnLesson(ownerId: string, productId: string, lessonId: string) {
  await ownedCourse(ownerId, productId);
  const [lesson] = await db.select().from(courseLessons).where(and(eq(courseLessons.id, lessonId), eq(courseLessons.productId, productId)));
  if (!lesson) throw notFound();
  return { ...lesson, questions: parseQuiz(lesson.quiz).questions };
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

type CourseLessonInput = LessonInput & { freePreview: boolean };

export function createLesson(ownerId: string, productId: string, { published: live, ...input }: CourseLessonInput) {
  return changeCourse(ownerId, productId, async (tx) => {
    const [now] = await tx.select({ n: count(), last: max(courseLessons.position) }).from(courseLessons).where(eq(courseLessons.productId, productId));
    if ((now?.n ?? 0) >= MAX_LESSONS) throw new HttpError(400, `A course can have up to ${MAX_LESSONS} lessons`, "too_many_lessons");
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
    throw new HttpError(409, "People have bought this course or started paying for it, so its published lessons stay. You can still change what's in this one.", "has_students");
  }
  const [others] = await tx.select({ n: count() }).from(courseLessons).where(and(eq(courseLessons.productId, product.id), published));
  if (product.status === "published" && (others?.n ?? 0) <= 1) {
    throw new HttpError(409, "This is the course's only published lesson. Publish another one first, or unpublish the course.", "last_lesson");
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
    const [lesson] = await tx
      .update(courseLessons)
      .set({ ...input, publishedAt: live ? (before.publishedAt ?? new Date()) : null })
      .where(eq(courseLessons.id, lessonId))
      .returning();
    return lesson!;
  });
}

export function deleteLesson(ownerId: string, productId: string, lessonId: string) {
  return changeCourse(ownerId, productId, async (tx, product) => {
    await assertCanGo(tx, product, await lessonIn(tx, productId, lessonId));
    await tx.delete(courseLessons).where(eq(courseLessons.id, lessonId));
  });
}

/** Swaps places with the one above or below. At the end of the list it does nothing. */
export function moveLesson(ownerId: string, productId: string, lessonId: string, direction: "up" | "down") {
  return changeCourse(ownerId, productId, async (tx) => {
    const lesson = await lessonIn(tx, productId, lessonId);
    const up = direction === "up";
    const [other] = await tx
      .select({ id: courseLessons.id, position: courseLessons.position })
      .from(courseLessons)
      .where(and(eq(courseLessons.productId, productId), up ? lt(courseLessons.position, lesson.position) : gt(courseLessons.position, lesson.position)))
      .orderBy(up ? desc(courseLessons.position) : asc(courseLessons.position))
      .limit(1);
    if (!other) return;
    await tx.update(courseLessons).set({ position: other.position }).where(eq(courseLessons.id, lesson.id));
    await tx.update(courseLessons).set({ position: lesson.position }).where(eq(courseLessons.id, other.id));
  });
}

// ---------- Students and visitors ----------

/** The published lessons, for the course's public page: titles only */
export function publicOutline(productId: string) {
  return db.select(outline).from(courseLessons).where(and(eq(courseLessons.productId, productId), published)).orderBy(...lessonOrder);
}

/** The same with what this student has finished */
export async function studentOutline(productId: string, orderId: string) {
  const rows = await db
    .select({ ...outline, doneAt: courseProgress.doneAt })
    .from(courseLessons)
    .leftJoin(courseProgress, and(eq(courseProgress.lessonId, courseLessons.id), eq(courseProgress.orderId, orderId)))
    .where(and(eq(courseLessons.productId, productId), published))
    .orderBy(...lessonOrder);
  return rows.map(({ doneAt, freePreview: _, ...l }) => ({ ...l, done: doneAt !== null }));
}

export async function readLesson(productId: string, lessonId: string) {
  const [lesson] = await db.select().from(courseLessons).where(and(eq(courseLessons.id, lessonId), eq(courseLessons.productId, productId), published));
  if (!lesson) throw notFound();
  return forReading(lesson);
}

export async function markLesson(productId: string, orderId: string, lessonId: string, done: boolean) {
  await readLesson(productId, lessonId); // it has to be in the course they bought
  if (done) await db.insert(courseProgress).values({ orderId, lessonId }).onConflictDoNothing();
  else await db.delete(courseProgress).where(and(eq(courseProgress.orderId, orderId), eq(courseProgress.lessonId, lessonId)));
}

/** A free preview lesson from a course that's on sale */
export async function readPreview(storeSlug: string, productSlug: string, lessonId: string) {
  const [row] = await db
    .select({ lesson: courseLessons, product: { title: products.title, slug: products.slug, price: products.price }, store: { name: stores.name, slug: stores.slug } })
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
