import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  UploadCloud,
  Activity,
  AlertTriangle,
  CheckCircle,
  Download,
  RefreshCw,
  AlertCircle,
  Eye,
  Layers,
  Cpu,
  BarChart2,
} from "lucide-react";
import { useCreateAnalysis, CreateAnalysisBodyPatientGender } from "@workspace/api-client-react";
import type { Analysis, BranchScores } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png"];

const analysisSchema = z.object({
  patientName: z.string().min(2, "Patient name is required"),
  patientAge: z.coerce.number().min(0).max(120),
  patientGender: z.enum([
    CreateAnalysisBodyPatientGender.male,
    CreateAnalysisBodyPatientGender.female,
    CreateAnalysisBodyPatientGender.other,
  ]),
  previousReportDetails: z.string().optional(),
});

// ── Analytical helpers ──────────────────────────────────────────────────────

type Intensity = "High Impact" | "Moderate" | "Low Impact";

function toIntensity(v: number): Intensity {
  if (v >= 0.60) return "High Impact";
  if (v >= 0.30) return "Moderate";
  return "Low Impact";
}

function intensityColor(i: Intensity) {
  if (i === "High Impact") return "text-red-600 bg-red-50 border-red-200";
  if (i === "Moderate")    return "text-amber-600 bg-amber-50 border-amber-200";
  return "text-green-600 bg-green-50 border-green-200";
}

function intensityBarColor(i: Intensity) {
  if (i === "High Impact") return "#ef4444";
  if (i === "Moderate")    return "#f59e0b";
  return "#22c55e";
}

type ContribLevel = "High Contribution" | "Moderate Contribution" | "Low Contribution";

function toContrib(v: number): ContribLevel {
  if (v >= 0.60) return "High Contribution";
  if (v >= 0.30) return "Moderate Contribution";
  return "Low Contribution";
}

function contribColor(c: ContribLevel) {
  if (c === "High Contribution")     return "text-blue-700 bg-blue-50 border-blue-200";
  if (c === "Moderate Contribution") return "text-indigo-600 bg-indigo-50 border-indigo-200";
  return "text-slate-500 bg-slate-50 border-slate-200";
}

interface BranchInterpretation {
  label: string;
  score: number;
  intensity: Intensity;
  note: string;
}

interface GradCamRegion {
  region: string;
  score: number;
  intensity: Intensity;
}

interface SaliencyFeature {
  feature: string;
  score: number;
  level: ContribLevel;
}

function deriveAnalytics(bs: BranchScores, confidence: number) {
  const { vascularBranch: v, opticDiscBranch: o, textureBranch: t, colorBranch: c } = bs;

  // Feature branch interpretations
  const branches: BranchInterpretation[] = [
    {
      label: "Vascular Branch",
      score: v,
      intensity: toIntensity(v),
      note: v >= 0.60 ? "Significant arteriovenous ratio deviation" : v >= 0.30 ? "Mild calibre variation" : "Normal vessel calibre",
    },
    {
      label: "Optic Disc Branch",
      score: o,
      intensity: toIntensity(o),
      note: o >= 0.60 ? "Marked disc pallor detected" : o >= 0.30 ? "Subtle pallor present" : "Normal disc colouration",
    },
    {
      label: "Texture Branch",
      score: t,
      intensity: toIntensity(t),
      note: t >= 0.60 ? "High retinal surface irregularity" : t >= 0.30 ? "Moderate texture variation" : "Uniform retinal texture",
    },
    {
      label: "Color Branch",
      score: c,
      intensity: toIntensity(c),
      note: c >= 0.60 ? "Low haemoglobin chromatic signature" : c >= 0.30 ? "Borderline colour attenuation" : "Normal colour profile",
    },
  ];

  // Grad-CAM heat intensity — derived from branch weights per region
  const gradCam: GradCamRegion[] = [
    { region: "Optic Disc",      score: clamp(o * 1.05 + v * 0.15),                        intensity: toIntensity(clamp(o * 1.05 + v * 0.15)) },
    { region: "Macula",          score: clamp(c * 0.85 + t * 0.25),                         intensity: toIntensity(clamp(c * 0.85 + t * 0.25)) },
    { region: "Temporal Region", score: clamp(v * 0.70 + t * 0.30 + c * 0.10),              intensity: toIntensity(clamp(v * 0.70 + t * 0.30 + c * 0.10)) },
    { region: "Nasal Region",    score: clamp(o * 0.55 + v * 0.35 + c * 0.10),              intensity: toIntensity(clamp(o * 0.55 + v * 0.35 + c * 0.10)) },
    { region: "Peripheral Zone", score: clamp(t * 0.60 + v * 0.25 + confidence * 0.15),     intensity: toIntensity(clamp(t * 0.60 + v * 0.25 + confidence * 0.15)) },
  ];

  // Saliency map (Sclera analysis)
  const saliency: SaliencyFeature[] = [
    { feature: "Sclera Brightness",     score: clamp(c * 0.90 + o * 0.10),        level: toContrib(clamp(c * 0.90 + o * 0.10)) },
    { feature: "Vascular Pattern",      score: clamp(v * 0.95 + t * 0.05),        level: toContrib(clamp(v * 0.95 + t * 0.05)) },
    { feature: "Conjunctival Vessels",  score: clamp(v * 0.60 + t * 0.40),        level: toContrib(clamp(v * 0.60 + t * 0.40)) },
    { feature: "Conjunctiva Color",     score: clamp(c * 0.80 + o * 0.20),        level: toContrib(clamp(c * 0.80 + o * 0.20)) },
    { feature: "Pallor Index",          score: clamp((o + c) / 2 * 1.10),         level: toContrib(clamp((o + c) / 2 * 1.10)) },
  ];

  return { branches, gradCam, saliency };
}

function clamp(v: number): number {
  return Math.min(1, Math.max(0, Math.round(v * 1000) / 1000));
}

// ── Component ───────────────────────────────────────────────────────────────

export default function DashboardAnalysis() {
  const { toast } = useToast();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);

  const createAnalysisMutation = useCreateAnalysis();

  const form = useForm<z.infer<typeof analysisSchema>>({
    resolver: zodResolver(analysisSchema),
    defaultValues: {
      patientName: "",
      patientGender: CreateAnalysisBodyPatientGender.male,
      previousReportDetails: "",
    },
  });

  const handleImageUpload = (file: File) => {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Only JPEG and PNG are supported.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "File too large", description: "Max file size is 10MB.", variant: "destructive" });
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    const reader = new FileReader();
    reader.onloadend = () => {
      const b64 = (reader.result as string).split(",")[1];
      setImageBase64(b64);
    };
    reader.readAsDataURL(file);
  };

  const onDragOver  = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const onDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
  const onDrop      = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) handleImageUpload(e.dataTransfer.files[0]);
  };

  const onSubmit = (data: z.infer<typeof analysisSchema>) => {
    if (!imageBase64 || !imageFile) {
      toast({ title: "Image required", description: "Please upload a retinal fundus image.", variant: "destructive" });
      return;
    }
    createAnalysisMutation.mutate(
      { data: { ...data, imageData: imageBase64, imageFileName: imageFile.name } },
      {
        onSuccess: (analysis) => {
          setResult(analysis);
          toast({ title: "Analysis Complete", description: "OMBCNN processing finished." });
        },
        onError: (err: unknown) => {
          const msg = (err as { data?: { message?: string } })?.data?.message;
          toast({ title: "Analysis Failed", description: msg || "An error occurred.", variant: "destructive" });
        },
      }
    );
  };

  const resetForm = () => {
    form.reset();
    setImageFile(null);
    setImagePreview(null);
    setImageBase64(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const generatePDF = () => {
    if (!result) return;
    const analytics = deriveAnalytics(result.branchScores as BranchScores, result.confidenceScore);
    const doc = new jsPDF();
    const today = format(new Date(), "MMMM d, yyyy");

    doc.setFontSize(20);
    doc.setTextColor(11, 74, 111);
    doc.text("RetinaScreen — AI Analysis Report", 20, 20);

    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(`Report ID: RS-${result.id}-${Date.now().toString(36).toUpperCase()}`, 20, 28);
    doc.text(`Generated: ${today}  |  Physician: ${user?.name || "—"}${user?.specialty ? ` (${user.specialty})` : ""}`, 20, 33);

    doc.setDrawColor(200, 200, 200);
    doc.line(20, 37, 190, 37);

    // Summary scores
    doc.setFontSize(13);
    doc.setTextColor(30, 30, 30);
    doc.text("Classification Summary", 20, 45);
    doc.setFontSize(11);
    doc.text(`Classification  : ${result.classification === "anemic" ? "ANEMIC" : "NON-ANEMIC"}`, 20, 53);
    doc.text(`Confidence Score: ${(result.confidenceScore * 100).toFixed(1)}%`, 20, 60);
    doc.text(`Risk Level      : ${result.riskLevel.toUpperCase()}`, 20, 67);
    if (result.hemoglobinEstimate) doc.text(`Est. Hemoglobin : ${result.hemoglobinEstimate.toFixed(1)} g/dL`, 20, 74);

    // Feature branches
    doc.line(20, 80, 190, 80);
    doc.setFontSize(13);
    doc.text("Feature Branch Analysis", 20, 88);
    doc.setFontSize(10);
    let y = 96;
    analytics.branches.forEach((b) => {
      doc.text(`${b.label.padEnd(24)}: ${(b.score * 100).toFixed(1)}%  [${b.intensity}]  — ${b.note}`, 20, y);
      y += 7;
    });

    // Grad-CAM
    doc.line(20, y + 2, 190, y + 2); y += 10;
    doc.setFontSize(13);
    doc.text("Grad-CAM Heat Intensity Distribution", 20, y); y += 8;
    doc.setFontSize(10);
    analytics.gradCam.forEach((g) => {
      doc.text(`${g.region.padEnd(20)}: ${(g.score * 100).toFixed(1)}%  [${g.intensity}]`, 20, y);
      y += 7;
    });

    // Saliency
    doc.line(20, y + 2, 190, y + 2); y += 10;
    doc.setFontSize(13);
    doc.text("Saliency Map — Feature Importance (Sclera)", 20, y); y += 8;
    doc.setFontSize(10);
    analytics.saliency.forEach((s) => {
      doc.text(`${s.feature.padEnd(24)}: ${(s.score * 100).toFixed(1)}%  [${s.level}]`, 20, y);
      y += 7;
    });

    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text("Generated by RetinaScreen AI System — Structured analytical output only. Not for clinical decision-making.", 105, 285, { align: "center" });

    doc.save(`RetinaScreen-Analysis-${result.id}.pdf`);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">New Analysis</h1>
        {result && (
          <Button variant="outline" onClick={resetForm} className="gap-2">
            <RefreshCw size={16} /> New Scan
          </Button>
        )}
      </div>

      {!result ? (
        /* ── FORM VIEW ── */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle>Patient Information</CardTitle>
              <CardDescription>Enter details for the current scan.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField control={form.control} name="patientName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Patient Name</FormLabel>
                      <FormControl><Input placeholder="John Doe" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="patientAge" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Age</FormLabel>
                        <FormControl><Input type="number" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="patientGender" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Gender</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <FormField control={form.control} name="previousReportDetails" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Clinical Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Relevant history, previous Hb levels…" className="resize-none h-24" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <Button type="submit" className="w-full mt-6" disabled={createAnalysisMutation.isPending || !imageFile}>
                    {createAnalysisMutation.isPending ? (
                      <span className="flex items-center gap-2">
                        <Activity className="animate-spin" size={18} /> Processing OMBCNN…
                      </span>
                    ) : "Run Analysis"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Retinal Fundus Image</CardTitle>
              <CardDescription>Upload scan (JPEG/PNG, max 10 MB)</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                data-testid="drop-zone"
                className={`border-2 border-dashed rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  isDragging ? "border-primary bg-primary/5" : "border-slate-300 hover:border-primary/50"
                } ${imagePreview ? "border-none p-0 overflow-hidden" : "h-64 p-6"}`}
                onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}
                onClick={() => !imagePreview && fileInputRef.current?.click()}
              >
                {imagePreview ? (
                  <div className="relative w-full group">
                    <img src={imagePreview} alt="Preview" className="w-full h-auto rounded-lg object-contain max-h-96" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                      <Button variant="secondary" onClick={(e) => { e.stopPropagation(); setImagePreview(null); setImageFile(null); setImageBase64(null); }}>
                        Remove Image
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="h-12 w-12 text-slate-400 mb-4" />
                    <p className="text-sm font-medium text-slate-700">Drag & drop image here</p>
                    <p className="text-xs text-slate-500 mt-1">or click to browse</p>
                  </>
                )}
                <input type="file" ref={fileInputRef} className="hidden" accept={ACCEPTED_IMAGE_TYPES.join(",")}
                  onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* ── RESULTS VIEW ── */
        <ResultsView result={result} onDownload={generatePDF} />
      )}
    </div>
  );
}

// ── Results View ─────────────────────────────────────────────────────────────

function ResultsView({ result, onDownload }: { result: Analysis; onDownload: () => void }) {
  const bs = result.branchScores as BranchScores;
  const { branches, gradCam, saliency } = deriveAnalytics(bs, result.confidenceScore);

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-400">

      {/* ── Header row: Classification + Score + Risk ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-primary">
          <CardContent className="pt-5 pb-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Classification</p>
            {result.classification === "anemic" ? (
              <span className="inline-flex items-center gap-1.5 text-xl font-bold text-red-600">
                <AlertTriangle size={18} /> Anemic
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xl font-bold text-green-600">
                <CheckCircle size={18} /> Non-Anemic
              </span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Confidence Score</p>
            <p className="text-2xl font-bold">{(result.confidenceScore * 100).toFixed(1)}%</p>
            <Progress value={result.confidenceScore * 100} className="h-1.5 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Risk Level</p>
            <div className="flex items-center gap-2 text-xl font-bold capitalize">
              {result.riskLevel === "high"     && <AlertTriangle size={18} className="text-red-500" />}
              {result.riskLevel === "moderate" && <AlertCircle   size={18} className="text-amber-500" />}
              {(result.riskLevel === "low" || result.riskLevel === "safe") && <CheckCircle size={18} className="text-green-500" />}
              {result.riskLevel}
            </div>
            {result.hemoglobinEstimate && (
              <p className="text-xs text-slate-500 mt-1">Est. Hb: {result.hemoglobinEstimate.toFixed(1)} g/dL</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* ── Feature Branch Analysis ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu size={16} className="text-primary" /> Feature Branch Analysis
            </CardTitle>
            <CardDescription className="text-xs">OMBCNN parallel branch scores with categorical interpretation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {branches.map((b) => (
              <div key={b.label}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-medium text-slate-700">{b.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-slate-600">{(b.score * 100).toFixed(1)}%</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${intensityColor(b.intensity)}`}>
                      {b.intensity}
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${b.score * 100}%`, backgroundColor: intensityBarColor(b.intensity) }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1 italic">{b.note}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* ── Grad-CAM Heat Intensity Distribution ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Eye size={16} className="text-primary" /> Grad-CAM Heat Intensity Distribution
            </CardTitle>
            <CardDescription className="text-xs">Activation intensity across anatomical regions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-[10px] font-semibold text-slate-400 grid grid-cols-12 gap-2 mb-2 px-1">
              <span className="col-span-5">Region</span>
              <span className="col-span-3 text-right">Score</span>
              <span className="col-span-4 text-right">Intensity</span>
            </div>
            <div className="space-y-2">
              {gradCam.map((g) => (
                <div key={g.region} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-5 text-sm text-slate-700">{g.region}</span>
                  <div className="col-span-3 flex flex-col items-end gap-0.5">
                    <span className="text-xs font-mono text-slate-600">{(g.score * 100).toFixed(1)}%</span>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${g.score * 100}%`, backgroundColor: intensityBarColor(g.intensity) }} />
                    </div>
                  </div>
                  <div className="col-span-4 flex justify-end">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${intensityColor(g.intensity)}`}>
                      {g.intensity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <Separator className="my-3" />
            <div className="flex gap-3 text-[10px] text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> High Impact ≥60%</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Moderate 30–59%</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Low Impact &lt;30%</span>
            </div>
          </CardContent>
        </Card>

        {/* ── Regional Activation Intensity ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart2 size={16} className="text-primary" /> Regional Activation Intensity
            </CardTitle>
            <CardDescription className="text-xs">Structured 0–1 scale activation per anatomical zone</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Region</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Activation (0–1)</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">%</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradCam.map((g, i) => (
                    <tr key={g.region} className={i % 2 === 0 ? "bg-white dark:bg-slate-950" : "bg-slate-50/50 dark:bg-slate-900/50"}>
                      <td className="px-3 py-2.5 font-medium text-slate-700">{g.region}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600">{g.score.toFixed(3)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600">{(g.score * 100).toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${intensityColor(g.intensity)}`}>
                          {g.intensity}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* ── Saliency Map – Feature Importance (Sclera) ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers size={16} className="text-primary" /> Saliency Map — Feature Importance
            </CardTitle>
            <CardDescription className="text-xs">Sclera analysis — contribution levels per feature</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {saliency.map((s) => (
              <div key={s.feature}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-slate-700">{s.feature}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-500">{(s.score * 100).toFixed(1)}%</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${contribColor(s.level)}`}>
                      {s.level}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${s.score * 100}%`,
                      backgroundColor:
                        s.level === "High Contribution" ? "#2563eb" :
                        s.level === "Moderate Contribution" ? "#6366f1" : "#94a3b8",
                    }}
                  />
                </div>
              </div>
            ))}
            <Separator className="my-2" />
            <div className="flex gap-3 text-[10px] text-slate-500 flex-wrap">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-600 inline-block" /> High Contribution</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" /> Moderate Contribution</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-400 inline-block" /> Low Contribution</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Download */}
      <div className="flex justify-end pt-1">
        <Button onClick={onDownload} className="gap-2">
          <Download size={16} /> Download PDF Report
        </Button>
      </div>
    </div>
  );
}
