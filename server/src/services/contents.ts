// What a buyer gets for their money, by kind of product
import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { products, type Product } from "../db/schema.js";

export type Contents = { fileCount: number; lessonCount: number };

/** Columns for any query that selects from products */
export const contentCounts = {
  fileCount: sql<number>`(select count(*) from product_files pf where pf.product_id = "products"."id" and pf.is_active and pf.lesson_id is null)`.mapWith(Number),
  lessonCount: sql<number>`(select count(*) from course_lessons cl where cl.product_id = "products"."id" and cl.published_at is not null)`.mapWith(Number),
};

export async function contentsOf(productId: string): Promise<Contents> {
  const [row] = await db.select(contentCounts).from(products).where(eq(products.id, productId));
  return row ?? { fileCount: 0, lessonCount: 0 };
}

/** Whether a buyer would get something: files, the next steps for a service, or a course's lessons. */
export function isDeliverable(product: Pick<Product, "kind" | "nextSteps">, contents: Contents) {
  if (product.kind === "service") return !!product.nextSteps;
  return product.kind === "course" ? contents.lessonCount > 0 : contents.fileCount > 0;
}
