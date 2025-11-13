import express from "express";
import dotenv from "dotenv";
import helmet from "helmet";
import connectDB from "./utils/db.js";
import cors from "cors";
import logger from "./utils/logger.js";
import { RateLimiterRedis } from "rate-limiter-flexible";
import Redis from "ioredis";
import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import identityRoutes from "./routes/identity-service.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();
dotenv.config();

// Connect DB
connectDB();

// Security & middleware
app.use(helmet());
app.use(express.json());
app.use(cors());

// Redis client
const redisClient = new Redis(process.env.REDIS_URL);

// Log every request
app.use((req, res, next) => {
  logger.info(`Received ${req.method} request for ${req.url}`);
  logger.info(`Request body: ${JSON.stringify(req.body, null, 2)}`);
  next();
});

// Global rate limiting with rate-limiter-flexible
const rateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: "middleware",
  points: 10, // 10 requests
  duration: 60, // per 60 seconds
  blockDuration: 60, // block for 1 minute if exceeded
});

app.use((req, res, next) => {
  rateLimiter
    .consume(req.ip)
    .then(() => next())
    .catch(() => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
      res.status(429).json({ message: "Too many requests" });
    });
});

// IP-based rate limiting for sensitive endpoints
const sensitiveEndpointLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 requests per windowMs
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true, // Include RateLimit-* headers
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

// Apply sensitive limiter only to critical routes
app.use("/api/auth/register", sensitiveEndpointLimiter);
app.use("/api/auth/login", sensitiveEndpointLimiter);
app.use("/api/auth/refresh-token", sensitiveEndpointLimiter);
app.use("/api/auth/logout", sensitiveEndpointLimiter);

// Routes
app.use("/api/auth", identityRoutes);

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  logger.info(`Identity Service running on port ${PORT}`);
});


//unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`);
    // Close server & exit process
    // server.close(() => process.exit(1));
});