// Load environment variables
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import helmet from "helmet";
import Redis from "ioredis";
import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";

import connectDB from "./utils/db.js"
import logger from "./utils/logger.js"; // ✅ Import logger
import errorHandler from "./middleware/errorHandler.js";
import postRoutes from "./routes/post-routes.js"; // ✅ Import routes
import { connectToRabbitMQ } from "./utils/rabbitmq.js";



const app = express();
const PORT = process.env.PORT || 3002;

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
app.use("/api/posts/create-post", sensitiveEndpointLimiter);
app.use("/api/posts/all-posts", sensitiveEndpointLimiter);

// routes -> pass redisclient to routes
app.use(
  "/api/posts",
  (req, res, next) => {
    req.redisClient = redisClient; // 👈 attach redisClient to the request
    next(); // 👈 continue to next middleware (postRoutes)
  },
  postRoutes
);


// Error handler
app.use(errorHandler);


async function startServer() {
  try {
    await connectToRabbitMQ();
    app.listen(PORT, () => {
      logger.info(`Post service running on port ${PORT}`);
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
