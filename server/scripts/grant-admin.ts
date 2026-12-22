// Gives (or takes away) access to the admin panel. Deliberately not possible through the API.
// The person must have logged in to Mindvill at least once, so their profile exists.
//
// Usage:
//   npm run admin:grant -- you@example.com
//   npm run admin:grant -- you@example.com --revoke
//   npm run admin:grant -- --list
import { eq } from "drizzle-orm";
import { db } from "../src/db/index.js";
import { profiles } from "../src/db/schema.js";

const args = process.argv.slice(2);
const revoke = args.includes("--revoke");
const list = args.includes("--list");
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();

try {
  if (list) {
    const admins = await db.select({ email: profiles.email }).from(profiles).where(eq(profiles.role, "admin"));
    console.log(admins.length ? admins.map((a) => `• ${a.email}`).join("\n") : "No admins yet.");
  } else if (!email) {
    console.error("Give an email: npm run admin:grant -- you@example.com");
    process.exitCode = 1;
  } else {
    const [updated] = await db
      .update(profiles)
      .set({ role: revoke ? "user" : "admin" })
      .where(eq(profiles.email, email))
      .returning({ email: profiles.email, role: profiles.role });
    if (!updated) {
      console.error(`✗ No account with ${email}. Log in to Mindvill once with that email, then run this again.`);
      process.exitCode = 1;
    } else {
      console.log(revoke ? `✓ ${updated.email} is no longer an admin.` : `✓ ${updated.email} is now an admin. Open /admin on the site.`);
    }
  }
} finally {
  process.exit();
}
