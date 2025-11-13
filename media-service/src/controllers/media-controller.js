import Media from "../models/Media.js";
import { uploadMediaToCloudinary } from "../utils/cloudinary.js";
import logger from "../utils/logger.js";

// ✅ Upload Media Controller
export const uploadMedia = async (req, res) => {
  logger.info("🎬 Starting media upload process");

  try {
    // ✅ Check if a file was attached in the request
    if (!req.file) {
      logger.error("❌ No file found in request");
      return res.status(400).json({
        success: false,
        message: "No file found. Please add a file and try again!",
      });
    }

    // ✅ Extract file info (from Multer middleware)
    const { originalname, mimetype, buffer } = req.file;
    const userId = req.user.userId; // added from auth middleware

    logger.info(`📁 File details - Name: ${originalname}, Type: ${mimetype}`);
    logger.info("☁️ Uploading to Cloudinary...");

    // ✅ Upload the file to Cloudinary
    const cloudinaryUploadResult = await uploadMediaToCloudinary(req.file);

    logger.info(
      `✅ Cloudinary upload successful - Public ID: ${cloudinaryUploadResult.public_id}`
    );

    // ✅ Save media record in MongoDB
    const newlyCreatedMedia = new Media({
      publicId: cloudinaryUploadResult.public_id,
      originalName: originalname,
      mimeType: mimetype,
      url: cloudinaryUploadResult.secure_url,
      userId,
    });

    await newlyCreatedMedia.save();

    // ✅ Send success response to client
    res.status(201).json({
      success: true,
      mediaId: newlyCreatedMedia._id,
      url: newlyCreatedMedia.url,
      message: "🎉 Media uploaded successfully",
    });

  } catch (error) {
    // ❌ Handle unexpected errors
    logger.error("🚨 Error creating media", error);
    res.status(500).json({
      success: false,
      message: "Error creating media",
    });
  }
};


// ✅ Fetch all media uploaded by the authenticated user
export const getAllMedia = async (req, res) => {
  try {
    /**
     * Get the userId from the authenticated request.
     * The `authenticateRequest` middleware attaches the user object to req.user.
     * So here we access req.user.userId (the user's MongoDB ID).
     */
    const userId = req.user.userId;

    // Find all media in the DB where userId matches the logged-in user
    const mediaFiles = await Media.find({ userId }).sort({ createdAt: -1 });

    // If no media found, respond with a 404
    if (mediaFiles.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No media found for this user",
      });
    }

    // ✅ Media found — return response to user
    return res.status(200).json({
      success: true,
      count: mediaFiles.length,
      media: mediaFiles,
    });

  } catch (error) {
    // Log the error for debugging
    logger.error("Error fetching medias", error);

    return res.status(500).json({
      success: false,
      message: "Error fetching medias",
    });
  }
};
