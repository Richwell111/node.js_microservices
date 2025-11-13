// routes/identity-service.js
import express from "express";
import { loginUser, logoutUser, refreshTokenUser, registerUser } from "../controllers/identity-controller.js";

const router = express.Router();

// Register new user
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/refresh-token", refreshTokenUser);
router.post("/logout", logoutUser);


export default router;
