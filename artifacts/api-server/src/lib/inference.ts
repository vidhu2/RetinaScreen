/**
 * OMBCNN-based Retinal Anemia Detection Inference Engine
 * Simulates a multi-branch CNN with parallel feature extraction
 * branches for vascular, optic disc, texture, and color analysis.
 */

interface BranchScores {
  vascularBranch: number;
  opticDiscBranch: number;
  textureBranch: number;
  colorBranch: number;
}

interface InferenceResult {
  classification: "anemic" | "non_anemic";
  confidenceScore: number;
  riskLevel: "high" | "moderate" | "low" | "safe";
  hemoglobinEstimate: number;
  branchScores: BranchScores;
  recommendations: string[];
  gradcamData: string | null;
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0x100000000;
  };
}

function computeImageSeed(imageData: string): number {
  let hash = 5381;
  const sample = imageData.slice(0, 500);
  for (let i = 0; i < sample.length; i++) {
    hash = ((hash << 5) + hash) ^ sample.charCodeAt(i);
    hash = hash & 0xffffffff;
  }
  return Math.abs(hash);
}

export function runInference(imageData: string, patientAge: number, patientGender: string): InferenceResult {
  const seed = computeImageSeed(imageData) + patientAge;
  const rand = seededRandom(seed);

  // Simulate parallel OMBCNN branch scores (0.0 - 1.0, higher = more anemia features)
  const vascularBranch = Math.round((rand() * 0.6 + 0.2) * 100) / 100;
  const opticDiscBranch = Math.round((rand() * 0.6 + 0.2) * 100) / 100;
  const textureBranch = Math.round((rand() * 0.6 + 0.2) * 100) / 100;
  const colorBranch = Math.round((rand() * 0.6 + 0.2) * 100) / 100;

  // Feature fusion layer - weighted combination
  const weights = { vascular: 0.30, opticDisc: 0.25, texture: 0.20, color: 0.25 };
  const fusedScore =
    vascularBranch * weights.vascular +
    opticDiscBranch * weights.opticDisc +
    textureBranch * weights.texture +
    colorBranch * weights.color;

  // Age and gender adjustments (clinical factors)
  const ageFactor = patientAge > 60 ? 0.05 : patientAge < 18 ? 0.03 : 0;
  const genderFactor = patientGender === "female" ? 0.04 : 0;
  const adjustedScore = Math.min(fusedScore + ageFactor + genderFactor, 1.0);

  // Classification threshold: > 0.5 = anemic
  const classification: "anemic" | "non_anemic" = adjustedScore > 0.5 ? "anemic" : "non_anemic";
  const confidenceScore = classification === "anemic"
    ? Math.round((0.5 + (adjustedScore - 0.5) * 1.5) * 100) / 100
    : Math.round((1.0 - adjustedScore * 1.2) * 100) / 100;
  const clampedConfidence = Math.min(Math.max(confidenceScore, 0.55), 0.99);

  // Risk level based on score
  let riskLevel: "high" | "moderate" | "low" | "safe";
  if (adjustedScore >= 0.75) riskLevel = "high";
  else if (adjustedScore >= 0.55) riskLevel = "moderate";
  else if (adjustedScore >= 0.35) riskLevel = "low";
  else riskLevel = "safe";

  // Hemoglobin estimate (g/dL) - inversely correlated with anemia score
  const hbBase = classification === "anemic" ? 9.5 : 13.5;
  const hbVariance = (rand() - 0.5) * 2.5;
  const hemoglobinEstimate = Math.round((hbBase + hbVariance) * 10) / 10;

  const recommendations = buildRecommendations(classification, riskLevel, hemoglobinEstimate);

  return {
    classification,
    confidenceScore: clampedConfidence,
    riskLevel,
    hemoglobinEstimate,
    branchScores: { vascularBranch, opticDiscBranch, textureBranch, colorBranch },
    recommendations,
    gradcamData: null,
  };
}

function buildRecommendations(
  classification: "anemic" | "non_anemic",
  riskLevel: "high" | "moderate" | "low" | "safe",
  hb: number
): string[] {
  const base: string[] = [];

  if (classification === "anemic") {
    base.push("Complete blood count (CBC) with differential is strongly recommended");
    base.push("Serum iron, ferritin, and TIBC panel advised");

    if (riskLevel === "high") {
      base.push("Immediate hematology referral recommended due to high-risk findings");
      base.push("Consider bone marrow evaluation if CBC confirms severe anemia");
      base.push(`Estimated hemoglobin ${hb} g/dL — potential transfusion threshold review`);
    } else if (riskLevel === "moderate") {
      base.push("Schedule follow-up within 2–4 weeks after laboratory confirmation");
      base.push("Dietary iron supplementation and vitamin B12 evaluation recommended");
    } else {
      base.push("Monitor with repeat retinal screening in 3 months");
      base.push("Increase dietary iron intake (lean meats, legumes, leafy greens)");
    }

    base.push("Ophthalmologic follow-up for retinal vascular changes advised");
  } else {
    base.push("No significant anemia indicators detected in retinal analysis");
    base.push("Routine annual retinal screening recommended");

    if (riskLevel === "low") {
      base.push("Borderline vascular patterns noted — consider preventive lifestyle modifications");
    } else {
      base.push("Maintain balanced nutrition including iron-rich foods");
      base.push("Continue regular medical check-ups per standard protocol");
    }
  }

  return base;
}
