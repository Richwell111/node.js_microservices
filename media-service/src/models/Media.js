// Import Mongoose ODM (Object Data Modeling library for MongoDB)
import mongoose from "mongoose";

// Define the schema (structure) for a media document in MongoDB
const mediaSchema = new mongoose.Schema(
  {
    // 🔹 Cloudinary public ID — used to identify and manage the uploaded file
    publicId: {
      type: String,
      required: true, // must always exist
    },

    // 🔹 Original file name — helps keep track of what the user uploaded
    originalName: {
      type: String,
      required: true,
    },

    // 🔹 MIME type — helps identify the file type (e.g., image/png, video/mp4)
    mimeType: {
      type: String,
      required: true,
    },

    // 🔹 Cloudinary file URL — direct link to the uploaded resource
    url: {
      type: String,
      required: true,
    },

    // 🔹 The ID of the user who uploaded the media
    userId: {
      type: mongoose.Schema.Types.ObjectId, // references a document ID in another collection
      ref: "User", // optional: used for population if you have a User model
      required: true,
    },
  },
  {
    // Automatically adds createdAt and updatedAt timestamps to each document
    timestamps: true,
  }
);

// Create a model called "Media" based on the schema
// This model represents the "media" collection in MongoDB
const Media = mongoose.model("Media", mediaSchema);

// Export the model to use it in controllers and services
export default Media;
