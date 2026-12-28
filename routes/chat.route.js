import express from "express"

import { protect } from "../middleware/protect.js"
import { agentchat, chat } from "../controller/chat.controller.js"

const router = express.Router()

router.route("/").post(protect,chat)
router.route("/agent").post(protect,agentchat)


export default router