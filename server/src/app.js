import { randomUUID } from "node:crypto";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import hpp from "hpp";
import pinoHttp from "pino-http";
import { getDatabaseStatus } from "./config/database.js";
import { errorHandler, notFoundHandler } from "./common/middleware/errorHandler.js";
import { databaseAvailability } from "./common/middleware/databaseAvailability.js";
import { rejectUnsafeMongoKeys } from "./common/middleware/security.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { webhook } from "./modules/payments/payment.controller.js";
import { asyncHandler } from "./common/middleware/asyncHandler.js";
import { apiRouter } from "./routes/index.js";
import { sitemap } from "./modules/seo/sitemap.controller.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(pinoHttp({
  logger,
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
  genReqId: (req, res) => {
    const id = req.headers["x-request-id"] || randomUUID();
    res.setHeader("x-request-id", id);
    return id;
  },
}));
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({
  origin(origin, callback) {
    const allowed = new Set(env.APP_ORIGIN.split(",").map((item) => item.trim()).filter(Boolean));
    if (!origin || allowed.has(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
}));
app.use(compression());

// Historical pending payments may still send signed callbacks. New checkout routes are disabled.
// Razorpay requires the exact bytes; this route must precede JSON parsing.
app.post("/api/v1/payments/webhook", express.raw({ type: "application/json", limit: "256kb" }), asyncHandler(webhook));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());
app.use(hpp());
app.use(rejectUnsafeMongoKeys);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 10_000 : 500,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 10_000 : 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { code: "RATE_LIMITED", message: "Too many attempts; please try again later" } },
});

app.get("/api/health", (_req, res) => {
  const database = getDatabaseStatus();
  const healthy = env.NODE_ENV === "test" || database.connected;
  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: { status: healthy ? "ok" : "degraded", database, timestamp: new Date().toISOString() },
  });
});
app.get("/sitemap.xml", databaseAvailability, asyncHandler(sitemap));
app.use("/api/v1/auth/login", sensitiveLimiter);
app.use("/api/v1/auth/register", sensitiveLimiter);
app.use("/api/v1/uploads", sensitiveLimiter);
app.use("/api/v1/payments/orders", sensitiveLimiter);
app.use("/api/v1/payments/verify", sensitiveLimiter);
app.use("/api/v1", apiLimiter, databaseAvailability, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
