import express from "express";
import cors from "cors";
import { env } from "./env.js";
import { attemptsRouter } from "./routes/attempts.js";
import { meRouter } from "./routes/me.js";
import { storesRouter } from "./routes/stores.js";
import { productsRouter } from "./routes/products.js";
import { storefrontRouter } from "./routes/storefront.js";
import { ordersRouter } from "./routes/orders.js";
import { deliveryRouter, libraryRouter } from "./routes/delivery.js";
import { adminRouter } from "./routes/admin.js";
import { supportRouter } from "./routes/support.js";
import { legalRouter } from "./routes/legal.js";
import { importsRouter } from "./routes/imports.js";
import { checkoutRouter, webhooksRouter } from "./routes/checkout.js";
import { academyRouter } from "./routes/academy.js";
import { cronRouter } from "./routes/cron.js";
import { communityRouter, manageRouter, unsubscribeRouter } from "./routes/community.js";
import { learnRouter } from "./routes/learn.js";
import { builderRouter } from "./routes/builder.js";
import { proRouter } from "./routes/pro.js";
import { walletRouter } from "./routes/wallet.js";
import { errorHandler, notFound } from "./middleware/error.js";

export const app = express();

app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" });
  next();
});
app.use(cors({ origin: env.clientUrls, credentials: true }));
app.use("/webhooks", webhooksRouter);
// Imports carry up to a few hundred rows; every other route keeps the 1 MB limit
app.use("/imports", express.json({ limit: "3mb" }));
app.use(express.json({ limit: "1mb" }));

// The API's home: opening api.mindvill.com in a browser shows this instead of "Route not found"
app.get("/", (_req, res) => {
  res.json({ name: `${env.brandName} API`, status: "ok", health: "/health", site: env.siteUrl });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/attempts", attemptsRouter);
app.use("/me", meRouter);
app.use("/stores", storesRouter);
app.use("/products", productsRouter);
app.use("/public", storefrontRouter);
app.use("/orders", ordersRouter);
app.use("/delivery", deliveryRouter);
app.use("/library", libraryRouter);
app.use("/admin", adminRouter);
app.use("/support", supportRouter);
app.use("/legal", legalRouter);
app.use("/imports", importsRouter);
app.use("/wallet", walletRouter);
app.use("/checkout", checkoutRouter);
app.use("/pro", proRouter);
app.use("/academy", academyRouter);
app.use("/learn", learnRouter);
app.use("/community", communityRouter);
app.use("/my-community", manageRouter);
app.use("/unsubscribe", unsubscribeRouter);
app.use("/builder", builderRouter);
app.use("/cron", cronRouter);

app.use(notFound);
app.use(errorHandler);

// Vercel may pick src/app.ts as the entry file, so it exports the app by default too.
export default app;
