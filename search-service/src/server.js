// Load environment variables
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import helmet from "helmet";
import Redis from "ioredis";
import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";

import connectDB from "./utils/db.js";
import logger from "./utils/logger.js"; // ✅ Import logger
import errorHandler from "./middleware/errorHandler.js";
import searchRoutes from "./routes/search-routes.js";
import { connectToRabbitMQ, consumeEvent } from "./utils/rabbitmq.js";
import { handlePostCreated, handlePostDeleted } from "./eventHandlers/search-event-handlers.js";

// Initialize Express app


const app = express();
const PORT = process.env.PORT || 3004;

// Connect DB
connectDB();

// Redis client
const redisClient = new Redis(process.env.REDIS_URL);

// Security & middleware
app.use(helmet());
app.use(express.json());
app.use(cors());

// Log every request
app.use((req, res, next) => {
  logger.info(`Received ${req.method} request to ${req.url}`);
  logger.info(`Request body: ${JSON.stringify(req.body, null, 2)}`);
  next();
});

// Sensitive endpoint rate limiter
const sensitiveEndpointLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50,
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Sensitive endpoint rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      message:
        "Too many requests from this IP, please try again after 15 minutes",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});

// Apply limiter only to critical routes
app.use("/api/search/posts", sensitiveEndpointLimiter);


// routes -> pass redis client to routes
app.use(
  "/api/search",
  (req, res, next) => {
    req.redisClient = redisClient; // 👈 attach redisClient to the request
    next(); // 👈 continue to next middleware (searchRoutes)
  },
  searchRoutes
);

// Error handler
app.use(errorHandler);

async function startServer() {
  try {
    await connectToRabbitMQ();

    //consume the events here 
    await consumeEvent("post-created",handlePostCreated)
    await consumeEvent("post-deleted",handlePostDeleted)
    app.listen(PORT, () => {
      logger.info(`Search service running on port ${PORT}`);
    });
  } catch (error) {
    logger.error("Failed to connect to server", error);
    process.exit(1);
  }
}

startServer();

// Handle unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at", promise, "reason:", reason);
});
