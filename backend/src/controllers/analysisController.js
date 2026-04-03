import fs from "fs/promises";
import PDFDocument from "pdfkit";
import Analysis from "../models/Analysis.js";
import { analyzeWithML } from "../services/mlService.js";

export async function analyzeResume(req, res, next) {
  const uploadedPath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ message: "Resume PDF is required" });
    }

    const { jobDescription } = req.body;
    if (!jobDescription || jobDescription.trim().length < 20) {
      return res
        .status(400)
        .json({ message: "Job description must be at least 20 characters" });
    }

    const mlResponse = await analyzeWithML(uploadedPath, jobDescription);

    const analysis = await Analysis.create({
      user: req.user.id,
      filename: req.file.originalname,
      jobDescription,
      score: mlResponse.score,
      missingSkills: mlResponse.missing_skills || [],
      suggestions: mlResponse.suggestions || [],
      foundKeywords: mlResponse.found_keywords || [],
    });

    return res.status(201).json({
      id: analysis._id,
      score: analysis.score,
      missing_skills: analysis.missingSkills,
      suggestions: analysis.suggestions,
      found_keywords: analysis.foundKeywords,
      createdAt: analysis.createdAt,
    });
  } catch (error) {
    if (error.response?.data?.detail) {
      return res.status(502).json({ message: error.response.data.detail });
    }
    return next(error);
  } finally {
    if (uploadedPath) {
      await fs.unlink(uploadedPath).catch(() => null);
    }
  }
}

export async function getMyAnalyses(req, res, next) {
  try {
    const analyses = await Analysis.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json(analyses);
  } catch (error) {
    return next(error);
  }
}

export async function getAnalytics(req, res, next) {
  try {
    const analyses = await Analysis.find({ user: req.user.id })
      .sort({ createdAt: 1 })
      .lean();

    const avgScore =
      analyses.length === 0
        ? 0
        : analyses.reduce((sum, item) => sum + item.score, 0) / analyses.length;

    const trend = analyses.map((item) => ({
      date: item.createdAt.toISOString().slice(0, 10),
      score: item.score,
    }));

    return res.json({
      total: analyses.length,
      averageScore: Number(avgScore.toFixed(2)),
      trend,
    });
  } catch (error) {
    return next(error);
  }
}

export async function downloadReport(req, res, next) {
  try {
    const analysis = await Analysis.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();

    if (!analysis) {
      return res.status(404).json({ message: "Analysis not found" });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=analysis-${analysis._id}.pdf`
    );

    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);

    doc.fontSize(20).text("Resume Analyzer Report", { underline: true });
    doc.moveDown();
    doc.fontSize(12).text(`Generated: ${new Date().toLocaleString()}`);
    doc.text(`Resume: ${analysis.filename}`);
    doc.text(`Match Score: ${analysis.score}%`);

    doc.moveDown().fontSize(14).text("Found Keywords", { underline: true });
    doc.fontSize(12).text(analysis.foundKeywords.join(", ") || "None");

    doc.moveDown().fontSize(14).text("Missing Skills", { underline: true });
    doc.fontSize(12).text(analysis.missingSkills.join(", ") || "None");

    doc.moveDown().fontSize(14).text("Suggestions", { underline: true });
    if (analysis.suggestions.length === 0) {
      doc.fontSize(12).text("No suggestions.");
    } else {
      analysis.suggestions.forEach((item, index) => {
        doc.fontSize(12).text(`${index + 1}. ${item}`);
      });
    }

    doc.end();
    return undefined;
  } catch (error) {
    return next(error);
  }
}
