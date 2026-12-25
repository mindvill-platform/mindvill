import { sql } from "drizzle-orm";
import type { db } from "../db/index.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Makes requests about the same thing take turns until the transaction ends. A limit is "count the
 * recent ones, then add one": without this, many requests sent at the same moment all count before
 * any of them is added, and all get through. Count and add in this same transaction, with tx only.
 */
export async function takeTurns(tx: Tx, key: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
}
