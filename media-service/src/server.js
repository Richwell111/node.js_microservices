import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import Redis from "ioredis";
import RedisStore from "rate-limit-redis";
import rateLimit from "express-rate-limit";
import { RateLimiterRedis } from "rate-limiter-flexible";
import connectDB from "./utils/db.js";
import logger from "./utils/logger.js";
import errorHandler from "./middleware/errorHandler.js";
import mediaRoutes from "./routes/media-routes.js";

import { connectToRabbitMQ, consumeEvent } from "./utils/rabbitmq.js";
import { handlePostDeleted } from "./eventHandlers/media-event-handlers.js";


dotenv.config();

const app = express();
const PORT = process.env.PORT || 3003;

// Connect to MongoDB
connectDB();

// Connect to Redis
const redisClient = new Redis(process.env.REDIS_URL);

// Security & core middleware
app.use(cors());
app.use(helmet());
app.use(express.json());

// Log each incoming request
app.use((req, res, next) => {
  logger.info(`Received ${req.method} request to ${req.url}`);
  logger.debug(`Request body: ${JSON.stringify(req.body)}`);
  next();
});

// ---------------------------
// 🔒 1️⃣ Global Rate Limiter
// ---------------------------
const globalLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: "global",
  points: 10, // 10 requests allowed
  duration: 60, // per 60 seconds
  blockDuration: 60, // block for 1 minute if exceeded
});

app.use(async (req, res, next) => {
  try {
    await globalLimiter.consume(req.ip);
    next();
  } catch {
    logger.warn(`Global rate limit exceeded for IP: ${req.ip}`);
    res
      .status(429)
      .json({ message: "Too many requests, please try again later" });
  }
});

// ---------------------------------
// 🚨 2️⃣ Sensitive Endpoint Limiter
// ---------------------------------
const sensitiveEndpointLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50,
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Sensitive endpoint rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      message: "Too many requests, please try again after 15 minutes",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});
// Apply sensitive limiter only to critical routes
app.use("/api/media/upload", sensitiveEndpointLimiter);
app.use("/api/media/get", sensitiveEndpointLimiter);
// --------------------
// 🧩 Routes (Coming)
// --------------------
app.use("/api/media", mediaRoutes); 

// Error handler
app.use(errorHandler);

// --------------------
// 🚀 Start Server
// --------------------
async function startServer() {
  try {
    await connectToRabbitMQ();

    // Consume "post.deleted" event from Post service
    await consumeEvent("post-deleted", handlePostDeleted);

    app.listen(PORT, () => {
      logger.info(`Media service running on port ${PORT}`);
    });
  } catch (error) {
    logger.error("Failed to start server", error);
    process.exit(1);
  }
}

startServer();

// Handle unhandled rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at", promise, "reason:", reason);
});
