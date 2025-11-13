import Media from "../models/Media.js";
import { deleteMediaFromCloudinary } from "../utils/cloudinary.js";
import logger from "../utils/logger.js";

/**
 * 🗑️ Handle media cleanup when a post is deleted in the Post service
 *
 * This runs automatically when a RabbitMQ event with routingKey `post.deleted` arrives.
 */
export const handlePostDeleted = async (event) => {
  console.log("📩 Received post-deleted event:", event);

  const { postId, mediaIds } = event; // Extract postId and list of media _id's from event payloadeyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OGRjZDU2NTE4Mzg4Yzk3MGQwZDdjMmUiLCJ1c2VybmFtZSI6IlJpY2h3ZWxsIiwiaWF0IjoxNzYyNjI1NjE2LCJleHAiOjE3NjI2MjkyMTZ9.7Ax7WFXkdqVHiMr1p429cnaJQus8yD5dlGYC4IfgQXUeyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OGRjZDU2NTE4Mzg4Yzk3MGQwZDdjMmUiLCJ1c2VybmFtZSI6IlJpY2h3ZWxsIiwiaWF0IjoxNzYyNjI1NjE2LCJleHAiOjE3NjI2MjkyMTZ9.7Ax7WFXkdqVHiMr1p429cnaJQus8yD5dlGYC4IfgQXU

  try {
    // 1️⃣ Fetch all media documents that match the incoming mediaIds array
    const mediaToDelete = await Media.find({ _id: { $in: mediaIds } });

    // If no media exists, no need to continue
    if (mediaToDelete.length === 0) {
      logger.info(`No media found for deleted post: ${postId}`);
      return;
    }

    // 2️⃣ Loop through each media document and delete from Cloudinary + DB
    for (const media of mediaToDelete) {
      await deleteMediaFromCloudinary(media.publicId); // Delete from Cloudinary
      await Media.findByIdAndDelete(media._id); // Delete record from database

      logger.info(
        `✅ Deleted media ${media._id} (publicId: ${media.publicId}) for deleted post ${postId}`
      );
    }

    logger.info(`🎯 Finished processing media cleanup for post ${postId}`);
  } catch (error) {
    logger.error("❌ Error while deleting associated media files:", error);
  }
};
