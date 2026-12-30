import express from "express";

import { protect } from "../middleware/protect.js";
import {
  connectGoogle,
  connectInstagram,
  disconnectGoogle,
  disconnectInstagram,
  getIntegrations,
  googleCallback,
  instagramCallback,
} from "../controller/integeration.controller.js";

const router = express.Router();

router.route("/google/connect").get(protect, connectGoogle);
router.route("/google/callback").get(googleCallback);
router.route("/instagram/connect").get(protect, connectInstagram);
router.route("/instagram/callback").get(instagramCallback);

router.route("/instagram/disconnect").get(protect, disconnectInstagram);
router.route("/google/disconnect").get(protect, disconnectGoogle);
router.route("/all").get(protect, getIntegrations);

export default router;
