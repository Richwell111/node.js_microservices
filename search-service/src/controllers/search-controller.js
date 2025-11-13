import Search from "../models/Search.js";
import logger from "../utils/logger.js";

/**
 * 🔍 Search for posts using MongoDB text index.
 * Matches any post whose `content` field includes the query term.
 */
export const searchPostController = async (req, res) => {
  logger.info("🔍 Search endpoint hit!");

  try {
    // 1️⃣ Extract the search query from request query params
    const { query } = req.query;

    // If query is empty or missing
    if (!query || query.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }

    // 2️⃣ Perform MongoDB text search
    const results = await Search.find(
      { $text: { $search: query } },
      { score: { $meta: "textScore" } }
    )
      .sort({ score: { $meta: "textScore" } }) // Rank by relevance
      .limit(10); // Return top 10 matches

    // 3️⃣ Send back results
    res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    // ⚠️ Typo fix: "e" → "error"
    logger.error("❌ Error while searching posts:", error);
    res.status(500).json({
      success: false,
      message: "Server error while searching posts",
    });
  }
};
