import type { RequestHandler } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { profiles } from "../db/schema.js";
import { HttpError } from "../lib/errors.js";
import { getAuth } from "./auth.js";
import type { Actor } from "../services/audit.js";

declare global {
  namespace Express {
    interface Request {
      admin?: Actor;
    }
  }
}

/**
 * Use after requireAuth. Lets the request through only if the user's profile has the admin role,
 * read fresh from the database on every request so removing the role takes effect at once.
 * Everyone else gets the same 404 as a missing route, so the admin API isn't advertised.
 */
export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const auth = getAuth(req);
  const [profile] = await db
    .select({ id: profiles.id, email: profiles.email, role: profiles.role })
    .from(profiles)
    .where(eq(profiles.id, auth.id));
  if (profile?.role !== "admin") throw new HttpError(404, "Route not found", "not_found");
  req.admin = { id: profile.id, email: profile.email };
  next();
};

export function getAdmin(req: Express.Request): Actor {
  if (!req.admin) throw new HttpError(404, "Route not found", "not_found");
  return req.admin;
}
