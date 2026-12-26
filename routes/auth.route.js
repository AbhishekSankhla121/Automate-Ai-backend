import express from "express"
import { login, logout, me } from "../controller/auth.controller.js"
import { protect } from "../middleware/protect.js"

const router = express.Router()

router.route("/login").post(login)
router.route("/logout").get(logout)
router.route("/me").get(protect,me)

export default router