import { Router, type IRouter } from "express";
import { db, analysesTable } from "@workspace/db";
import { eq, and, desc, gte } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { runInference } from "../lib/inference";

const router: IRouter = Router();

router.get("/analyses", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const page = parseInt(String(req.query.page || "1"), 10);
  const limit = parseInt(String(req.query.limit || "10"), 10);
  const offset = (page - 1) * limit;

  const all = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.userId, userId))
    .orderBy(desc(analysesTable.createdAt));

  const total = all.length;
  const data = all.slice(offset, offset + limit).map(formatAnalysis);

  res.json({ data, total, page, limit });
});

router.post("/analyses", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const { patientName, patientAge, patientGender, previousReportDetails, imageData, imageFileName } = req.body;

  if (!patientName || patientAge == null || !patientGender || !imageData || !imageFileName) {
    res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
    return;
  }

  const age = parseInt(String(patientAge), 10);
  if (isNaN(age) || age < 0 || age > 120) {
    res.status(400).json({ error: "Bad Request", message: "Invalid patient age" });
    return;
  }

  // Run OMBCNN inference
  const result = runInference(imageData, age, patientGender);

  const [analysis] = await db.insert(analysesTable).values({
    userId,
    patientName,
    patientAge: age,
    patientGender,
    previousReportDetails: previousReportDetails || null,
    imageFileName,
    imageData,
    classification: result.classification,
    confidenceScore: result.confidenceScore,
    riskLevel: result.riskLevel,
    hemoglobinEstimate: result.hemoglobinEstimate,
    gradcamData: result.gradcamData,
    branchScores: result.branchScores,
    recommendations: result.recommendations,
  }).returning();

  res.status(201).json(formatAnalysis(analysis));
});

router.get("/analyses/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid ID" });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(and(eq(analysesTable.id, id), eq(analysesTable.userId, userId)));

  if (!analysis) {
    res.status(404).json({ error: "Not Found", message: "Analysis not found" });
    return;
  }

  res.json(formatAnalysis(analysis));
});

router.delete("/analyses/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid ID" });
    return;
  }

  const [deleted] = await db
    .delete(analysesTable)
    .where(and(eq(analysesTable.id, id), eq(analysesTable.userId, userId)))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Not Found", message: "Analysis not found" });
    return;
  }

  res.json({ success: true, message: "Analysis deleted" });
});

router.get("/analyses/:id/report", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid ID" });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(and(eq(analysesTable.id, id), eq(analysesTable.userId, userId)));

  if (!analysis) {
    res.status(404).json({ error: "Not Found", message: "Analysis not found" });
    return;
  }

  res.json({
    analysis: formatAnalysis(analysis),
    generatedAt: new Date().toISOString(),
    doctorName: req.user!.name,
    reportId: `RSR-${analysis.id.toString().padStart(6, "0")}-${Date.now().toString(36).toUpperCase()}`,
  });
});

function formatAnalysis(a: typeof analysesTable.$inferSelect) {
  return {
    id: a.id,
    patientName: a.patientName,
    patientAge: a.patientAge,
    patientGender: a.patientGender,
    previousReportDetails: a.previousReportDetails,
    imageFileName: a.imageFileName,
    imageData: a.imageData,
    classification: a.classification,
    confidenceScore: a.confidenceScore,
    riskLevel: a.riskLevel,
    hemoglobinEstimate: a.hemoglobinEstimate,
    gradcamData: a.gradcamData,
    branchScores: a.branchScores,
    recommendations: a.recommendations,
    createdAt: a.createdAt,
    userId: a.userId,
  };
}

export default router;
