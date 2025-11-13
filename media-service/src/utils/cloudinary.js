// Import the v2 Cloudinary SDK
import { v2 as cloudinary } from "cloudinary";
import logger from "./logger.js";
import dotenv from "dotenv";

dotenv.config(); // ✅ Loads variables from .env

// ✅ Configure Cloudinary using environment variables
// Make sure you use uppercase variable names
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME, // ✅ UPPERCASE
  api_key: process.env.API_KEY, // ✅ UPPERCASE
  api_secret: process.env.API_SECRET, // ✅ UPPERCASE
});

/**
 * 🔹 Upload media file to Cloudinary
 * @param {Object} file - File object from multer (contains file.buffer)
 * @returns {Promise<Object>} - The Cloudinary upload result (URL, public_id, etc.)
 */
export const uploadMediaToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "auto", // Auto-detect image, video, etc.
      },
      (error, result) => {
        if (error) {
          logger.error("❌ Error while uploading media to Cloudinary:", error);
          reject(error);
        } else {
          logger.info("✅ Successfully uploaded media to Cloudinary");
          resolve(result);
        }
      }
    );

    uploadStream.end(file.buffer); // Send the file buffer to Cloudinary
  });
};

/**
 * 🔹 Delete media file from Cloudinary by its publicId
 * @param {string} publicId - Cloudinary public ID of the file to delete
 * @returns {Promise<Object>} - The Cloudinary deletion result
 */
export const deleteMediaFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    logger.info(`🗑️ Media deleted successfully from Cloudinary: ${publicId}`);
    return result;
  } catch (error) {
    logger.error("❌ Error deleting media from Cloudinary:", error);
    throw error;
  }
};
