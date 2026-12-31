// The Academy: short written lessons grouped in courses, some with a video and a quiz. It's free, and it's
// how people find us: anyone can see the courses and read the first lesson of each. The rest need a free account.
import { and, asc, count, desc, eq, gt, isNotNull, isNull, lt, max, ne, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { academyCourses, academyLessons, academyProgress, profiles, type AcademyLesson } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { parseQuiz, type LessonInput } from "../lib/lesson.js";
import { slugify } from "../lib/slug.js";
import { recordAudit, type Actor } from "./audit.js";
import { creatorCourses, startedCourses } from "./learning.js";
import type { Viewer } from "./membership.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Whether there's anything to open yet: our own lessons, or a creator's course. */
export async function academyIsOpen() {
  const [row] = await db
    .select({ n: count() })
    .from(academyLessons)
    .innerJoin(academyCourses, eq(academyLessons.courseId, academyCourses.id))
    .where(and(isNotNull(academyLessons.publishedAt), isNotNull(academyCourses.publishedAt)));
  return (row?.n ?? 0) > 0 || (await creatorCourses()).length > 0;
}

const lessonOrder = [asc(academyLessons.position), asc(academyLessons.createdAt)] as const;

// ---------- For readers ----------

/** How long a lesson takes: its video, plus reading at about 200 words a minute. */
const minutesFor = (letters: number, videoMinutes: number | null) => Math.max(1, Math.round(letters / 1100) + (videoMinutes ?? 0));

/** Published courses and the titles of their lessons. With a user: what they've finished, and when. */
async function catalogue(userId: string | null) {
  const rows = await db
    .select({
      courseId: academyCourses.id, courseSlug: academyCourses.slug, courseTitle: academyCourses.title, subject: academyCourses.subject, summary: academyCourses.summary,
      slug: academyLessons.slug, title: academyLessons.title, chapter: academyLessons.chapter, videoMinutes: academyLessons.videoMinutes,
      letters: sql<number>`length(${academyLessons.body})`.mapWith(Number),
      hasVideo: sql<boolean>`${academyLessons.videoUrl} is not null`, doneAt: academyProgress.doneAt,
    })
    .from(academyCourses)
    .innerJoin(academyLessons, eq(academyLessons.courseId, academyCourses.id))
    .leftJoin(academyProgress, userId ? and(eq(academyProgress.lessonId, academyLessons.id), eq(academyProgress.userId, userId)) : sql`false`)
    .where(and(isNotNull(academyCourses.publishedAt), isNotNull(academyLessons.publishedAt)))
    .orderBy(asc(academyCourses.position), asc(academyCourses.createdAt), ...lessonOrder);

  type Lesson = { slug: string; title: string; chapter: string | null; hasVideo: boolean; minutes: number; done: boolean };
  const courses = new Map<string, { slug: string; title: string; subject: string; summary: string; lastDoneAt: Date | null; lessons: Lesson[] }>();
  for (const r of rows) {
    const course = courses.get(r.courseId) ?? { slug: r.courseSlug, title: r.courseTitle, subject: r.subject, summary: r.summary, lastDoneAt: null, lessons: [] };
    course.lessons.push({ slug: r.slug, title: r.title, chapter: r.chapter, hasVideo: r.hasVideo, minutes: minutesFor(r.letters, r.hasVideo ? r.videoMinutes : null), done: r.doneAt !== null });
    if (r.doneAt && (!course.lastDoneAt || r.doneAt > course.lastDoneAt)) course.lastDoneAt = r.doneAt;
    courses.set(r.courseId, course);
  }
  return [...courses.values()];
}

/** For people without an account. */
export async function publicAcademy() {
  const [courses, creators] = await Promise.all([catalogue(null), creatorCourses()]);
  return { courses: courses.map(({ lastDoneAt: _, lessons, ...course }) => ({ ...course, lessons: lessons.map(({ done: _, ...lesson }) => lesson) })), creators };
}

/** welcome: they haven't been greeted yet, so the Academy opens with that. */
export async function academyFor(viewer: Viewer) {
  const userId = viewer.id;
  const [[profile], courses, creators, started] = await Promise.all([
    db.select({ welcomedAt: profiles.academyWelcomedAt }).from(profiles).where(eq(profiles.id, userId)),
    catalogue(userId),
    creatorCourses(),
    startedCourses(viewer),
  ]);
  return { welcome: !profile?.welcomedAt && courses.every((c) => !c.lastDoneAt), courses, creators, started };
}

export async function markWelcomed(userId: string) {
  await db.update(profiles).set({ academyWelcomedAt: new Date() }).where(and(eq(profiles.id, userId), isNull(profiles.academyWelcomedAt)));
}

/** firstOnly: just the course's first published lesson, the one anyone can read. */
export async function readLesson(courseSlug: string, lessonSlug: string, { firstOnly }: { firstOnly: boolean }) {
  const lessons = await db
    .select({ id: academyLessons.id, slug: academyLessons.slug, title: academyLessons.title, body: academyLessons.body, videoUrl: academyLessons.videoUrl, quiz: academyLessons.quiz })
    .from(academyLessons)
    .innerJoin(academyCourses, eq(academyLessons.courseId, academyCourses.id))
    .where(and(eq(academyCourses.slug, courseSlug), firstOnly ? undefined : eq(academyLessons.slug, lessonSlug), isNotNull(academyCourses.publishedAt), isNotNull(academyLessons.publishedAt)))
    .orderBy(...lessonOrder)
    .limit(1);
  const found = lessons[0];
  if (!found || found.slug !== lessonSlug) throw new HttpError(404, "Lesson not found", "not_found");
  const { slug: _, ...lesson } = found;
  return { ...lesson, quiz: parseQuiz(lesson.quiz).questions };
}

export async function markLesson(userId: string, lessonId: string, done: boolean) {
  if (!done) {
    await db.delete(academyProgress).where(and(eq(academyProgress.userId, userId), eq(academyProgress.lessonId, lessonId)));
    return;
  }
  const [lesson] = await db.select({ id: academyLessons.id }).from(academyLessons).where(and(eq(academyLessons.id, lessonId), isNotNull(academyLessons.publishedAt)));
  if (!lesson) throw new HttpError(404, "Lesson not found", "not_found");
  await db.insert(academyProgress).values({ userId, lessonId }).onConflictDoNothing();
}

// ---------- For the team ----------

export async function listForTeam() {
  const courses = await db.select().from(academyCourses).orderBy(asc(academyCourses.position), asc(academyCourses.createdAt));
  const lessons = await db
    .select({
      id: academyLessons.id, courseId: academyLessons.courseId, title: academyLessons.title, chapter: academyLessons.chapter, publishedAt: academyLessons.publishedAt,
      hasVideo: sql<boolean>`${academyLessons.videoUrl} is not null`, hasQuiz: sql<boolean>`${academyLessons.quiz} <> ''`,
      finished: sql<number>`(select count(*) from academy_progress p where p.lesson_id = "academy_lessons"."id")`.mapWith(Number),
    })
    .from(academyLessons)
    .orderBy(...lessonOrder);
  return courses.map((c) => ({ ...c, lessons: lessons.filter((l) => l.courseId === c.id) }));
}

async function freeSlug(title: string, taken: (slug: string) => Promise<boolean>, fallback: string) {
  const base = slugify(title) || fallback;
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await taken(slug))) return slug;
  }
}

const log = (tx: Tx, actor: Actor, action: string, id: string, title: string) =>
  recordAudit(tx, actor, { action: `academy.${action}`, targetType: "academy", targetId: id, details: { title } });

type AcademyLessonInput = LessonInput & { videoMinutes: number | null };
type CourseInput = { title: string; subject: string; summary: string; published: boolean };

/** "marketing" joins another course's "Marketing" instead of making a second group */
async function sameSpelling(tx: Tx, subject: string, exceptId?: string) {
  const [match] = await tx
    .select({ subject: academyCourses.subject })
    .from(academyCourses)
    .where(and(sql`lower(${academyCourses.subject}) = lower(${subject})`, exceptId ? ne(academyCourses.id, exceptId) : undefined))
    .orderBy(asc(academyCourses.createdAt))
    .limit(1);
  return match?.subject ?? subject;
}

export async function createCourse(actor: Actor, input: CourseInput) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('academy'))`); // one at a time: slugs and positions
    const slug = await freeSlug(input.title, async (s) => (await tx.select({ id: academyCourses.id }).from(academyCourses).where(eq(academyCourses.slug, s))).length > 0, "course");
    const [last] = await tx.select({ p: max(academyCourses.position) }).from(academyCourses);
    const [course] = await tx
      .insert(academyCourses)
      .values({ title: input.title, subject: await sameSpelling(tx, input.subject), summary: input.summary, slug, position: (last?.p ?? 0) + 1, publishedAt: input.published ? new Date() : null })
      .returning();
    await log(tx, actor, "course_create", course!.id, course!.title);
    return course!;
  });
}

const publishedAt = (published: boolean, before: Date | null) => (published ? (before ?? new Date()) : null);
const change = (published: boolean, before: Date | null, noun: string) =>
  published === (before !== null) ? `${noun}_update` : published ? `${noun}_publish` : `${noun}_unpublish`;

export async function updateCourse(actor: Actor, id: string, input: CourseInput) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(academyCourses).where(eq(academyCourses.id, id)).for("update");
    if (!before) throw new HttpError(404, "Course not found", "not_found");
    const [course] = await tx
      .update(academyCourses)
      .set({ title: input.title, subject: await sameSpelling(tx, input.subject, id), summary: input.summary, publishedAt: publishedAt(input.published, before.publishedAt) })
      .where(eq(academyCourses.id, id))
      .returning();
    await log(tx, actor, change(input.published, before.publishedAt, "course"), id, input.title);
    return course!;
  });
}

/** Only an empty course can go, so one click can't take a whole course of lessons with it. */
export async function deleteCourse(actor: Actor, id: string) {
  await db.transaction(async (tx) => {
    const [course] = await tx.select().from(academyCourses).where(eq(academyCourses.id, id)).for("update");
    if (!course) throw new HttpError(404, "Course not found", "not_found");
    const [lessons] = await tx.select({ n: count() }).from(academyLessons).where(eq(academyLessons.courseId, id));
    if (lessons?.n) throw new HttpError(409, "Delete its lessons first, or unpublish the course to hide it", "has_lessons");
    await tx.delete(academyCourses).where(eq(academyCourses.id, id));
    await log(tx, actor, "course_delete", id, course.title);
  });
}

export async function getLessonForTeam(id: string): Promise<AcademyLesson> {
  const [lesson] = await db.select().from(academyLessons).where(eq(academyLessons.id, id));
  if (!lesson) throw new HttpError(404, "Lesson not found", "not_found");
  return lesson;
}

export async function createLesson(actor: Actor, courseId: string, { published, ...input }: AcademyLessonInput) {
  return db.transaction(async (tx) => {
    const [course] = await tx.select({ id: academyCourses.id }).from(academyCourses).where(eq(academyCourses.id, courseId)).for("update");
    if (!course) throw new HttpError(404, "Course not found", "not_found");
    const slug = await freeSlug(input.title, async (s) => (await tx.select({ id: academyLessons.id }).from(academyLessons).where(and(eq(academyLessons.courseId, courseId), eq(academyLessons.slug, s)))).length > 0, "lesson");
    const [last] = await tx.select({ p: max(academyLessons.position) }).from(academyLessons).where(eq(academyLessons.courseId, courseId));
    const [lesson] = await tx
      .insert(academyLessons)
      .values({ ...input, courseId, slug, position: (last?.p ?? 0) + 1, publishedAt: published ? new Date() : null })
      .returning();
    await log(tx, actor, "lesson_create", lesson!.id, lesson!.title);
    return lesson!;
  });
}

export async function updateLesson(actor: Actor, id: string, { published, ...input }: AcademyLessonInput) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(academyLessons).where(eq(academyLessons.id, id)).for("update");
    if (!before) throw new HttpError(404, "Lesson not found", "not_found");
    const [lesson] = await tx
      .update(academyLessons)
      .set({ ...input, publishedAt: publishedAt(published, before.publishedAt) })
      .where(eq(academyLessons.id, id))
      .returning();
    await log(tx, actor, change(published, before.publishedAt, "lesson"), id, input.title);
    return lesson!;
  });
}

export async function deleteLesson(actor: Actor, id: string) {
  await db.transaction(async (tx) => {
    const [lesson] = await tx.delete(academyLessons).where(eq(academyLessons.id, id)).returning();
    if (!lesson) throw new HttpError(404, "Lesson not found", "not_found");
    await log(tx, actor, "lesson_delete", id, lesson.title);
  });
}

/** Swaps places with the one above or below. At the end of the list it does nothing. */
export async function move(kind: "course" | "lesson", id: string, direction: "up" | "down") {
  const table = kind === "course" ? academyCourses : academyLessons;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('academy'))`);
    const [item] = await tx.select({ position: table.position }).from(table).where(eq(table.id, id));
    if (!item) throw new HttpError(404, kind === "course" ? "Course not found" : "Lesson not found", "not_found");
    const inSameList = kind === "lesson" ? sql`${academyLessons.courseId} = (select course_id from academy_lessons where id = ${id})` : undefined;
    const [other] = await tx
      .select({ id: table.id, position: table.position })
      .from(table)
      .where(and(inSameList, direction === "up" ? lt(table.position, item.position) : gt(table.position, item.position)))
      .orderBy(direction === "up" ? desc(table.position) : asc(table.position))
      .limit(1);
    if (!other) return;
    await tx.update(table).set({ position: other.position }).where(eq(table.id, id));
    await tx.update(table).set({ position: item.position }).where(eq(table.id, other.id));
  });
}
