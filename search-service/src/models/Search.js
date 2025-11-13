import mongoose from "mongoose"; // Import mongoose (ES6 syntax)

// 🧩 Define schema for searchable posts
const searchPostSchema = new mongoose.Schema(
  {
    // 🔑 Unique identifier of the post (from Post service)
    postId: {
      type: String,
      required: true,
      unique: true, // Ensures no duplicate posts in search index
    },

    // 👤 The user who created the post
    userId: {
      type: String,
      required: true,
      index: true, // Improves performance when filtering by user
    },

    // 📝 The text content of the post (used for text search)
    content: {
      type: String,
      required: true,
    },
  },
  {
    // ⏰ Automatically adds createdAt and updatedAt timestamps
    timestamps: true,
  }
);

// 🔍 Create a text index on 'content' for full-text search capability
searchPostSchema.index({ content: "text" });

// ⬇️ Create a descending index on 'createdAt' for faster sorting (newest first)
searchPostSchema.index({ createdAt: -1 });

// 🧠 Create and export the Search model
const Search = mongoose.model("Search", searchPostSchema);

export default Search;
