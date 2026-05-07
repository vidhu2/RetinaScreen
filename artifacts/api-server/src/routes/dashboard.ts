import { Router, type IRouter } from "express";
import { db, analysesTable } from "@workspace/db";
import { eq, gte, desc } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/dashboard/stats", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const all = await db.select().from(analysesTable).where(eq(analysesTable.userId, userId));

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  const totalAnalyses = all.length;
  const highRiskCases = all.filter(a => a.riskLevel === "high" || a.riskLevel === "moderate").length;
  const lowRiskCases = all.filter(a => a.riskLevel === "low" || a.riskLevel === "safe").length;
  const anemicCount = all.filter(a => a.classification === "anemic").length;
  const nonAnemicCount = all.filter(a => a.classification === "non_anemic").length;
  const thisWeekCount = all.filter(a => new Date(a.createdAt) >= oneWeekAgo).length;
  const averageProbabilityScore = totalAnalyses > 0
    ? Math.round((all.reduce((sum, a) => sum + a.confidenceScore, 0) / totalAnalyses) * 100) / 100
    : 0;

  res.json({
    totalAnalyses,
    highRiskCases,
    lowRiskCases,
    averageProbabilityScore,
    anemicCount,
    nonAnemicCount,
    thisWeekCount,
  });
});

router.get("/dashboard/trend", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const all = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.userId, userId));

  // Group by date
  const byDate: Record<string, { total: number; anemic: number; nonAnemic: number }> = {};

  // Seed with last 7 days
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    byDate[key] = { total: 0, anemic: 0, nonAnemic: 0 };
  }

  for (const a of all) {
    const key = new Date(a.createdAt).toISOString().slice(0, 10);
    if (!byDate[key]) {
      byDate[key] = { total: 0, anemic: 0, nonAnemic: 0 };
    }
    byDate[key].total++;
    if (a.classification === "anemic") byDate[key].anemic++;
    else byDate[key].nonAnemic++;
  }

  const points = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, v]) => ({
      date,
      totalAnalyses: v.total,
      anemicCount: v.anemic,
      nonAnemicCount: v.nonAnemic,
    }));

  res.json({ points });
});

router.get("/dashboard/risk-distribution", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const all = await db.select().from(analysesTable).where(eq(analysesTable.userId, userId));

  const counts: Record<string, number> = { high: 0, moderate: 0, low: 0, safe: 0 };
  for (const a of all) {
    counts[a.riskLevel] = (counts[a.riskLevel] || 0) + 1;
  }

  const total = all.length;
  const items = Object.entries(counts).map(([riskLevel, count]) => ({
    riskLevel,
    count,
    percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
  }));

  res.json({ items });
});

router.get("/dashboard/recent", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const recent = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.userId, userId))
    .orderBy(desc(analysesTable.createdAt))
    .limit(5);

  res.json(recent.map(a => ({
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
  })));
});

export default router;
