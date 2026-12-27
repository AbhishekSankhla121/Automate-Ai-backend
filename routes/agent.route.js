import express from "express"

import { protect } from "../middleware/protect.js"
import { createAgent, deleteAgent, getAgentbyId, getAllAgent } from "../controller/agent.controller.js"

const router = express.Router()

router.route("/create").post(protect,createAgent)
router.route("/all").get(protect,getAllAgent)
router.route("/:id").get(protect,getAgentbyId).delete(protect,deleteAgent)

export default router