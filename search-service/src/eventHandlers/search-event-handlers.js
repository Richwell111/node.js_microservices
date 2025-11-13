import Search from "../models/Search.js";
import logger from "../utils/logger.js";


async function invalidatePostCache(req, input) {
  // 🔹 1️⃣ Build a cache key for a specific post
  // Example: "post:64dfb12e9e8d4f"
  const cachedKey = `post:${input}`;

  // Delete the cache for this specific post (if it exists)
  await req.redisClient.del(cachedKey);

  // 🔹 2️⃣ Find all cached pages of posts
  // Example keys might look like:
  // "posts:1:10", "posts:2:10", "posts:3:20", etc.
  const keys = await req.redisClient.keys("posts:*");

  // 🔹 3️⃣ If any paginated post caches exist, delete them
  // This ensures post lists get refreshed next time they're requested
  if (keys.length > 0) {
    await req.redisClient.del(keys);
  }

  // ✅ After this, all relevant cache data will be cleared.
  // The next call to `getAllPosts` will fetch fresh posts from MongoDB.
}

export default invalidatePostCache;

/**
 * Handles the creation of a post event and saves it to the Search collection.
 * @param {Object} event - The event object containing post details.
 */
export const handlePostCreated = async (event) => {
  try {
    const newSearchPost = new Search({
      postId: event.postId,
      userId: event.userId,
      content: event.content,
      createdAt: event.createdAt,
    });

    await newSearchPost.save();
    await invalidatePostCache(req, newSearchPost.postId.toString());
    logger.info(
      `✅ Search post created: ${
        event.postId
      }, ID: ${newSearchPost._id.toString()}`
    );
  } catch (error) {
    logger.error("❌ Error handling post creation event:", error);
  }
};

/**
 * Handles the deletion of a post event from the Search collection.
 * @param {Object} event - The event object containing post ID.
 */
export const handlePostDeleted = async (event) => {
  try {
    await Search.findOneAndDelete({ postId: event.postId });
    logger.info(`🗑️ Search post deleted: ${event.postId}`);
  } catch (error) {
    logger.error("❌ Error handling post deletion event:", error);
  }
};
