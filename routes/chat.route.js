import express from "express";

import { protect } from "../middleware/protect.js";
import { agentchat, approveTool, chat } from "../controller/chat.controller.js";

const router = express.Router();

router.route("/").post(protect, chat);
router.route("/agent").post(protect, agentchat);
router.route("/agent/resume").post(protect, approveTool);

export default router;
