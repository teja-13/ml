import { Router } from "express";
import {
  analyzeResume,
  downloadReport,
  getAnalytics,
  getMyAnalyses,
} from "../controllers/analysisController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = Router();

router.post("/analyze", authMiddleware, upload.single("resume"), analyzeResume);
router.get("/analyses", authMiddleware, getMyAnalyses);
router.get("/analyses/analytics", authMiddleware, getAnalytics);
router.get("/analyses/:id/report", authMiddleware, downloadReport);

export default router;
