import Post from "../models/Post.js";
import logger from "../utils/logger.js";
import { publishEvent } from "../utils/rabbitmq.js";

import { validateCreatePost } from "../utils/validation.js";

/**
 * 🧹 invalidatePostCache
 * 
 * This function removes outdated (stale) Redis cache entries
 * whenever a post is created, updated, or deleted.
 * 
 * It ensures the next user request fetches fresh data
 * from MongoDB instead of returning old cached results.
 */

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

export const createPost = async (req, res) => {
      logger.info("Create post endpoint hit");
      try {
        //validate the schema
        const { error } = validateCreatePost(req.body);
        if (error) {
          logger.warn("Validation error", error.details[0].message);
          return res.status(400).json({
            success: false,
            message: error.details[0].message,
          });
        }
        const { content, mediaIds } = req.body;
        const newlyCreatedPost = new Post({
          user: req.user.userId,
          content,
          mediaIds: mediaIds || [],
        });
        await newlyCreatedPost.save();
        await publishEvent("post-created", {
          postId: newlyCreatedPost._id.toString(),
          userId: newlyCreatedPost.user.toString(),
          content: newlyCreatedPost.content,
          createdAt: newlyCreatedPost.createdAt,
        });
        await invalidatePostCache(req, newlyCreatedPost._id.toString());
        res.status(201).json({
          success: true,
          message: "Post created",
        });
      } catch (error) {
          logger.error("Error creating post", error);
          res.status(500).json({
            success: false,
            message: "Error creating post",
          });
      }
}

export const getAllPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1; // current page (default 1)
    const limit = parseInt(req.query.limit) || 10; // items per page (default 10)
    const startIndex = (page - 1) * limit; // where to start fetching

    // 2. Create a unique cache key (for this page & limit combo)
    const cacheKey = `posts:${page}:${limit}`;
    const cachedPosts = await req.redisClient.get(cacheKey);

    if (cachedPosts) {
      return res.json(JSON.parse(cachedPosts));
    }

    // 3. Query MongoDB only if cache is empty
    const posts = await Post.find({})
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    const totalNoOfPosts = await Post.countDocuments();
    // 4. Build response object
    const result = {
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalNoOfPosts / limit),
      totalPosts: totalNoOfPosts,
    };

    // 5. Save result in Redis cache (expires in 300s = 5 mins)
    await req.redisClient.setex(cacheKey, 300, JSON.stringify(result));

    // 6. Send response
    res.json(result);
  } catch (error) {
     logger.error("Error fetching posts", error);
    res.status(500).json({
      success: false,
      message: "Error fetching posts",
    });
  
  }
}

export const getPost = async (req, res) => {
  try {
    // 1️⃣ Extract post ID from URL parameter
    const postId = req.params.id;

    // 2️⃣ Create a unique Redis cache key for this specific post
    const cacheKey = `post:${postId}`;

    // 3️⃣ Check if post data already exists in Redis cache
    const cachedPost = await req.redisClient.get(cacheKey);

    if (cachedPost) {
      // If found in cache, parse it and return it immediately
      return res.json(JSON.parse(cachedPost));
    }

    // 4️⃣ If not cached, fetch post from MongoDB
    const singlePostDetailsById = await Post.findById(postId);

    // 5️⃣ If post doesn’t exist, send 404
    if (!singlePostDetailsById) {
      return res.status(404).json({
        message: "Post not found",
        success: false,
      });
    }

    // 6️⃣ Cache the fetched post in Redis for 1 hour (3600 seconds)
    await req.redisClient.setex(
      cacheKey, // ✅ use cacheKey, not cachedPost
      3600, // TTL = 1 hour
      JSON.stringify(singlePostDetailsById)
    );

    // 7️⃣ Send response with post details
    res.json(singlePostDetailsById);
  } catch (error) {
    // 8️⃣ Log and handle any errors that occur
    logger.error("Error fetching post", error);
    res.status(500).json({
      success: false,
      message: "Error fetching post by ID",
    });
  }
};


// 🧹 Controller: Delete a post and clear related Redis cache
export const deletePost = async (req, res) => {
  try {
    // ✅ 1. Find the post AND ensure the user owns it
    // This prevents users from deleting someone else's posts
    const post = await Post.findOneAndDelete({
      _id: req.params.id, // Which post to delete
      user: req.user.userId, // Ensure ownership
    });

    // ✅ 2. If no post found → return 404 (not found)
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    // ✅ 3. Publish an event to RabbitMQ (EVENT DRIVEN ARCHITECTURE)
    // This sends a message to the message queue saying:
    // "A post was deleted. Here are the media files connected to it."
    //
    // Other microservices (e.g., Media Service) are subscribed to `post-deleted`
    // They will receive this event and delete related media files.
    await publishEvent("post-deleted", {
      postId: post._id.toString(),
      userId: req.user.userId,
      mediaIds: post.mediaIds,
    });

    // ✅ 4. Clear cache so deleted post doesn't show up again
    await invalidatePostCache(req, req.params.id);

    // ✅ 5. Send response back to the client
    res.json({
      success: true,
      message: "Post deleted successfully",
    });
  } catch (error) {
    // ❌ If something unexpected happens, log and return internal error
    logger.error("Error deleting post", error);
    res.status(500).json({
      success: false,
      message: "Error deleting post",
    });
  }
};

