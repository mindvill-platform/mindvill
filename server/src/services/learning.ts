// Opening a creator's course with an account. Each course says who can (courseAccess in schema.ts), and
// openCourse() is the one check every page, file and progress change goes through. Someone with a paid
// order for the course itself uses the private link from their purchase instead, whatever it's set to.
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { communities, courseEnrolments, courseLessons, orders, productFiles, products, profiles, stores, type Product, type Store } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { levelNames, levelOf, LEVELS } from "../lib/levels.js";
import { BUCKETS, storage } from "../lib/storage.js";
import { courseFile, markLesson, readLesson, studentOutline } from "./courses.js";
import { membersIn, type Viewer } from "./membership.js";
import { slowDown } from "./rate-limits.js";
import { GRACE_DAYS, teachingFor } from "./teaching.js";

type Course = Product & { courseAccess: NonNullable<Product["courseAccess"]> };
const DAY = 86_400_000;

// ---------- Who can open it ----------

/** What a course asks of people, in the details a page needs to explain it. Safe to show anyone. */
export async function waysIn(productId: string) {
  const [row] = await db
    .select({ course: products, community: communities, storeSlug: stores.slug })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .leftJoin(communities, and(eq(communities.storeId, stores.id), isNotNull(communities.publishedAt)))
    .where(eq(products.id, productId));
  const { course, community, storeSlug } = row!;
  const [needed] = course.courseAccess === "product" && course.courseProductId
    ? await db.select({ title: products.title, slug: products.slug, status: products.status }).from(products).where(eq(products.id, course.courseProductId))
    : [];
  return {
    access: course.courseAccess!,
    level: course.courseLevel ? { number: course.courseLevel, name: levelNames(community?.levelNames ?? null)[course.courseLevel - 1]!, points: LEVELS[course.courseLevel - 1]! } : null,
    days: course.courseDays,
    community: community && ["members", "level", "time"].includes(course.courseAccess!) ? { name: community.name, slug: storeSlug } : null,
    product: needed ? { title: needed.title, slug: needed.status === "published" ? needed.slug : null } : null,
  };
}

type Verdict = { allowed: true } | { allowed: false; why: "rule" | "closed" | "waiting"; opensAt?: Date };

/** For many courses at once, so a page of them asks the database the same few questions as a page of one. */
export async function verdicts(courses: { course: Course; store: Store }[], viewer: Viewer): Promise<Map<string, Verdict>> {
  const ids = courses.map((c) => c.course.id);
  if (!ids.length) return new Map();
  const needed = courses.flatMap((c) => (c.course.courseAccess === "product" && c.course.courseProductId ? [c.course.courseProductId] : []));
  const [started, bought, members] = await Promise.all([
    db.select().from(courseEnrolments).where(and(eq(courseEnrolments.userId, viewer.id), inArray(courseEnrolments.productId, ids))),
    needed.length ? db.selectDistinct({ id: orders.productId }).from(orders).where(and(eq(orders.buyerEmail, viewer.email), eq(orders.status, "paid"), inArray(orders.productId, needed))) : [],
    membersIn([...new Set(courses.map((c) => c.store.id))], viewer.id),
  ]);
  const owners = [...new Set(courses.map((c) => c.store.ownerId))];
  const teaching = new Map(await Promise.all(owners.map(async (id) => [id, (await teachingFor(id)).allowed] as const)));

  return new Map(courses.map(({ course, store }): [string, Verdict] => {
    if (store.ownerId === viewer.id) return [course.id, { allowed: true }];
    if (course.blockedAt) return [course.id, { allowed: false, why: "closed" }];
    const enrolled = started.find((e) => e.productId === course.id);
    const member = members.get(store.id);
    let verdict: Verdict = { allowed: false, why: "rule" };
    // Someone who started while it was free keeps it if the creator changes their mind
    if (course.courseAccess === "open" || enrolled?.startedAs === "open") verdict = { allowed: true };
    else if (course.courseAccess === "product") verdict = bought.some((b) => b.id === course.courseProductId) ? { allowed: true } : verdict;
    else if (member && member.role !== "member" && ["members", "level", "time"].includes(course.courseAccess)) verdict = { allowed: true };
    else if (member && course.courseAccess === "members") verdict = { allowed: true };
    else if (member && course.courseAccess === "level") verdict = levelOf(member.points) >= (course.courseLevel ?? 9) ? { allowed: true } : verdict;
    else if (member && course.courseAccess === "time") {
      const opensAt = new Date(member.joinedAt.getTime() + (course.courseDays ?? 0) * DAY);
      verdict = opensAt <= new Date() ? { allowed: true } : { allowed: false, why: "waiting", opensAt };
    }
    // Once the creator's Pro has ended, or the course is hidden, only people already in it carry on
    const taking = course.status === "published" && !store.heldAt && teaching.get(store.ownerId);
    if (verdict.allowed && !enrolled && !taking) verdict = { allowed: false, why: "closed" };
    return [course.id, verdict];
  }));
}

async function findCourse(courseId: string, viewer: Viewer) {
  const [row] = await db.select({ course: products, store: stores }).from(products).innerJoin(stores, eq(products.storeId, stores.id)).where(and(eq(products.id, courseId), eq(products.kind, "course")));
  if (!row) throw new HttpError(404, "Course not found", "not_found");
  const found = row as { course: Course; store: Store };
  const [order] = await db
    .select({ token: orders.accessToken })
    .from(orders)
    .where(and(eq(orders.productId, courseId), eq(orders.buyerEmail, viewer.email), eq(orders.status, "paid")))
    .orderBy(desc(orders.paidAt))
    .limit(1);
  const verdict = (await verdicts([found], viewer)).get(courseId)!;
  const hidden = found.course.status !== "published" || found.course.blockedAt || found.store.heldAt || found.course.courseAccess === "private";
  // Nobody learns that a hidden course exists by trying its address
  if (!verdict.allowed && !order && hidden) throw new HttpError(404, "Course not found", "not_found");
  return { ...found, verdict, token: order?.token ?? null };
}

const REFUSED: Record<Exclude<Verdict, { allowed: true }>["why"], [string, string]> = {
  rule: ["You can't open this course yet", "locked"],
  waiting: ["This course isn't open for you yet", "locked"],
  closed: ["This course isn't taking new students right now", "course_closed"],
};

async function openCourse(courseId: string, viewer: Viewer) {
  const found = await findCourse(courseId, viewer);
  if (!found.verdict.allowed) throw new HttpError(403, ...REFUSED[found.verdict.why]);
  return found;
}

// ---------- Learning ----------

/** The course's own page: what it is, whether they can open it, and how far they've got */
export async function courseHome(courseId: string, viewer: Viewer) {
  const { course, store, verdict, token } = await findCourse(courseId, viewer);
  const lessons = await studentOutline(course.id, { userId: viewer.id });
  return {
    course: { id: course.id, title: course.title, slug: course.slug, description: course.description, coverImageUrl: course.coverImageUrl, price: course.price },
    store: { name: store.name, slug: store.slug },
    mine: store.ownerId === viewer.id,
    listed: course.status === "published" && !course.blockedAt && !store.heldAt,
    /** They bought it: their place in it is kept with that purchase */
    token,
    verdict, ways: await waysIn(course.id),
    lessons,
    files: verdict.allowed ? await db.select({ id: productFiles.id, fileName: productFiles.fileName, sizeBytes: productFiles.sizeBytes }).from(productFiles)
      .where(and(eq(productFiles.productId, course.id), isNull(productFiles.lessonId), eq(productFiles.isActive, true))) : [],
  };
}

export async function openLesson(courseId: string, lessonId: string, viewer: Viewer) {
  const { course, store, token } = await openCourse(courseId, viewer);
  const [lesson, lessons] = await Promise.all([readLesson(course.id, lessonId), studentOutline(course.id, { userId: viewer.id })]);
  if (store.ownerId !== viewer.id) await db.insert(courseEnrolments).values({ productId: course.id, userId: viewer.id, startedAs: course.courseAccess }).onConflictDoNothing();
  return { store: { name: store.name, slug: store.slug }, product: { id: course.id, title: course.title }, lesson, lessons, token };
}

export async function markDone(courseId: string, lessonId: string, viewer: Viewer, done: boolean) {
  const { course } = await openCourse(courseId, viewer);
  await markLesson(course.id, { userId: viewer.id }, lessonId, done);
}

/** A 2-minute link to one of the course's files */
export async function courseDownload(courseId: string, fileId: string, viewer: Viewer) {
  const { course } = await openCourse(courseId, viewer);
  await slowDown(viewer.id, [{ name: "course:file", max: 60, seconds: 3600 }]);
  const [file] = await db.select().from(productFiles).where(and(eq(productFiles.id, fileId), eq(productFiles.productId, course.id), eq(productFiles.isActive, true), courseFile));
  if (!file) throw new HttpError(404, "File not found", "not_found");
  const { data, error } = await storage().from(BUCKETS.files).createSignedUrl(file.storagePath, 120, { download: file.fileName });
  if (error || !data) throw new HttpError(502, "Couldn't prepare your download. Please try again.", "storage_error");
  return data.signedUrl;
}

/** People who have the course: those who bought it or were given it, and those who opened it another way */
export async function studentsOf(productId: string) {
  const [[bought], [started]] = await Promise.all([
    db.select({ n: sql<number>`count(distinct ${orders.buyerEmail})`.mapWith(Number) }).from(orders).where(and(eq(orders.productId, productId), eq(orders.status, "paid"))),
    db.select({ n: count() }).from(courseEnrolments).innerJoin(profiles, eq(profiles.id, courseEnrolments.userId))
      .where(and(eq(courseEnrolments.productId, productId), sql`not exists (select 1 from orders o where o.product_id = ${productId} and o.buyer_email = ${profiles.email} and o.status = 'paid')`)),
  ]);
  return (bought?.n ?? 0) + (started?.n ?? 0);
}

// ---------- Lists of courses ----------
const lessonCount = sql<number>`(select count(*) from course_lessons cl where cl.product_id = "products"."id" and cl.published_at is not null)`.mapWith(Number);
const card = {
  id: products.id, title: products.title, slug: products.slug, description: sql<string | null>`left(${products.description}, 220)`, coverImageUrl: products.coverImageUrl,
  price: products.price, access: products.courseAccess, lessonCount, store: { name: stores.name, slug: stores.slug, logoUrl: stores.logoUrl },
};
const ON_SHOW = 60;

/** Pro creators' courses, for the Academy. Newest first. Not private ones, nor any that can't take students. */
export async function creatorCourses() {
  return db
    .select(card)
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .innerJoin(profiles, eq(stores.ownerId, profiles.id))
    .where(and(
      eq(products.kind, "course"), eq(products.status, "published"), isNull(products.blockedAt), isNull(stores.heldAt), sql`${products.courseAccess} <> 'private'`,
      or(eq(profiles.role, "admin"), gt(profiles.proUntil, sql`now() - make_interval(days => ${GRACE_DAYS})`)),
      sql`exists (select 1 from course_lessons cl where cl.product_id = ${products.id} and cl.published_at is not null)`,
    ))
    .orderBy(desc(products.createdAt))
    .limit(ON_SHOW);
}

/** Creators' courses this person has started with their account, the last one opened first */
export async function startedCourses(viewer: Viewer) {
  const rows = await db
    .select({ ...card, done: sql<number>`(select count(*) from learner_progress lp join course_lessons cl on cl.id = lp.lesson_id where cl.product_id = "products"."id" and cl.published_at is not null and lp.user_id = ${viewer.id})`.mapWith(Number) })
    .from(courseEnrolments)
    .innerJoin(products, eq(products.id, courseEnrolments.productId))
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(
      eq(courseEnrolments.userId, viewer.id), isNull(products.blockedAt),
      // The ones they bought are with their purchases
      sql`not exists (select 1 from orders o where o.product_id = "products"."id" and o.buyer_email = ${viewer.email} and o.status = 'paid')`,
    ))
    .orderBy(desc(courseEnrolments.createdAt))
    .limit(30);
  return rows;
}

/** A store's courses for its community's classroom, each with whether this member can open it */
export async function classroom(store: Store, viewer: Viewer) {
  const rows = await db.select().from(products).where(and(
    eq(products.storeId, store.id), eq(products.kind, "course"), eq(products.status, "published"), isNull(products.blockedAt), sql`${products.courseAccess} <> 'private'`,
  )).orderBy(desc(products.createdAt)).limit(ON_SHOW);
  const courses = rows as Course[];
  if (!courses.length) return [];
  const ids = courses.map((c) => c.id);
  const [allowed, counts, bought, details] = await Promise.all([
    verdicts(courses.map((course) => ({ course, store })), viewer),
    db.select({ id: courseLessons.productId, n: count(), done: sql<number>`count(lp.lesson_id)`.mapWith(Number) }).from(courseLessons)
      .leftJoin(sql`learner_progress lp`, sql`lp.lesson_id = ${courseLessons.id} and lp.user_id = ${viewer.id}`)
      .where(and(inArray(courseLessons.productId, ids), isNotNull(courseLessons.publishedAt))).groupBy(courseLessons.productId),
    db.select({ id: orders.productId, token: orders.accessToken }).from(orders).where(and(inArray(orders.productId, ids), eq(orders.buyerEmail, viewer.email), eq(orders.status, "paid"))),
    Promise.all(courses.map((c) => waysIn(c.id))),
  ]);
  return courses.map((c, i) => {
    const n = counts.find((x) => x.id === c.id);
    return {
      id: c.id, title: c.title, slug: c.slug, description: c.description?.slice(0, 220) ?? null, coverImageUrl: c.coverImageUrl, price: c.price,
      lessonCount: n?.n ?? 0, done: n?.done ?? 0, verdict: allowed.get(c.id)!, ways: details[i]!, token: bought.find((b) => b.id === c.id)?.token ?? null,
    };
  });
}
