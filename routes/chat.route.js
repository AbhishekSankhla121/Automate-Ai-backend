import express from "express"

import { protect } from "../middleware/protect.js"
import { chat } from "../controller/chat.controller.js"

const router = express.Router()

router.route("/").post(protect,chat)


export default router