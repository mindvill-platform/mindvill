import { Router } from "express";
import { z } from "zod";
import { requireAuth, getAuth } from "../middleware/auth.js";
import { importCustomers, importProducts, listImports, MAX_CUSTOMER_ROWS, MAX_PRODUCT_ROWS } from "../services/imports.js";

export const importsRouter = Router();
importsRouter.use(requireAuth, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const cell = z.string().max(6000).optional();
const common = {
  fileName: z.string().trim().min(1).max(200),
  source: z.enum(["selar", "gumroad", "paystack", "sheet", "other"]).nullable().default(null),
  dryRun: z.boolean().default(true),
};

importsRouter.get("/", async (req, res) => {
  res.json({ imports: await listImports(getAuth(req).id), limits: { products: MAX_PRODUCT_ROWS, customers: MAX_CUSTOMER_ROWS } });
});

// POST /imports/products: { fileName, source, dryRun, rows: [{ title, description, price, currency, coverImageUrl }] }
importsRouter.post("/products", async (req, res) => {
  const body = z
    .object({
      ...common,
      rows: z
        .array(z.object({ title: cell, description: cell, price: cell, currency: cell, coverImageUrl: cell }))
        .min(1, "The file has no rows")
        .max(MAX_PRODUCT_ROWS, `Import up to ${MAX_PRODUCT_ROWS} products at a time. Split the file and import the rest after.`),
    })
    .parse(req.body ?? {});
  res.json(await importProducts(getAuth(req).id, body));
});

// POST /imports/customers: { fileName, source, dryRun, sendEmail, rows: [{ email, name, productId, purchasedAt }] }
importsRouter.post("/customers", async (req, res) => {
  const body = z
    .object({
      ...common,
      sendEmail: z.boolean().default(false),
      rows: z
        .array(z.object({ email: cell, name: cell, productId: z.uuid().nullable().optional(), purchasedAt: cell }))
        .min(1, "The file has no rows")
        .max(MAX_CUSTOMER_ROWS, `Import up to ${MAX_CUSTOMER_ROWS} customers at a time. Split the file and import the rest after.`),
    })
    .parse(req.body ?? {});
  res.json(await importCustomers(getAuth(req).id, body));
});
