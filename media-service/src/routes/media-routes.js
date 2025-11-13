import express from "express";
import multer from "multer";
import { uploadMedia, getAllMedia } from "../controllers/media-controller.js";
import { authenticateRequest } from "../middleware/authMiddleware.js";
import logger from "../utils/logger.js";

const router = express.Router();

/**
 * ✅ Configure Multer for handling file uploads in memory
 * - `memoryStorage()` keeps files in memory as Buffer instead of saving them locally.
 * - Limit file size to 5MB (5 * 1024 * 1024 bytes)
 * - `single("file")` means only one file will be uploaded under the form-data key "file"
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
}).single("file");

/**
 * @route   POST /upload
 * @desc    Upload a media file (images/videos/documents)
 * @access  Private (Requires JWT authentication)
 */
router.post(
  "/upload",
  authenticateRequest, // 🔐 Verify user authentication before allowing upload
  (req, res, next) => {
    // 🧩 Run Multer upload manually so we can catch errors and handle them gracefully
    upload(req, res, function (err) {
      // ⚠️ Handle errors specifically thrown by Multer (e.g., file too large)
      if (err instanceof multer.MulterError) {
        logger.error("Multer error while uploading:", err);
        return res.status(400).json({
          message: "Multer error while uploading:",
          error: err.message,
          stack: err.stack,
        });
      }

      // ⚠️ Handle any other unknown error that occurred during upload
      else if (err) {
        logger.error("Unknown error occurred while uploading:", err);
        return res.status(500).json({
          message: "Unknown error occurred while uploading:",
          error: err.message,
          stack: err.stack,
        });
      }

      // ❌ Handle case where no file was uploaded in the request
      if (!req.file) {
        return res.status(400).json({
          message: "No file found!",
        });
      }

      // ✅ If everything is fine, move on to the next middleware (controller)
      next();
    });
  },
  uploadMedia // 🎯 Controller that uploads file to Cloudinary and saves metadata to MongoDB
);

/**
 * @route   GET /get
 * @desc    Fetch all uploaded media records
 * @access  Private (Requires authentication)
 */
router.get("/get", authenticateRequest, getAllMedia);

export default router;
