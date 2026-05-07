import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { UploadCloud, Image as ImageIcon, Activity, AlertTriangle, CheckCircle, Download, FileText, AlertCircle, RefreshCw } from "lucide-react";
import { useCreateAnalysis, CreateAnalysisBodyPatientGender } from "@workspace/api-client-react";
import type { Analysis } from "@workspace/api-client-react";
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

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png"];

const analysisSchema = z.object({
  patientName: z.string().min(2, "Patient name is required"),
  patientAge: z.coerce.number().min(0).max(120),
  patientGender: z.enum([CreateAnalysisBodyPatientGender.male, CreateAnalysisBodyPatientGender.female, CreateAnalysisBodyPatientGender.other]),
  previousReportDetails: z.string().optional(),
});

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
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Only JPEG and PNG are supported.", variant: "destructive" });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "File too large", description: "Max file size is 10MB.", variant: "destructive" });
      return;
    }

    setImageFile(file);
    
    // Create preview
    const objectUrl = URL.createObjectURL(file);
    setImagePreview(objectUrl);

    // Create base64
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // remove data:image/jpeg;base64, prefix
      const base64Data = base64String.split(',')[1];
      setImageBase64(base64Data);
    };
    reader.readAsDataURL(file);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  };

  const onSubmit = (data: z.infer<typeof analysisSchema>) => {
    if (!imageBase64 || !imageFile) {
      toast({ title: "Image required", description: "Please upload a retinal fundus image.", variant: "destructive" });
      return;
    }

    createAnalysisMutation.mutate(
      {
        data: {
          ...data,
          imageData: imageBase64,
          imageFileName: imageFile.name,
        },
      },
      {
        onSuccess: (analysis) => {
          setResult(analysis);
          toast({ title: "Analysis Complete", description: "Retinal scan processed successfully." });
        },
        onError: (err: any) => {
          toast({ title: "Analysis Failed", description: err?.data?.message || "An error occurred.", variant: "destructive" });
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
    
    const doc = new jsPDF();
    const today = format(new Date(), 'MMMM d, yyyy');
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(11, 74, 111); // Primary blue
    doc.text("RetinaScreen Analysis Report", 20, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Report ID: RS-${result.id}-${new Date().getTime().toString().slice(-6)}`, 20, 30);
    doc.text(`Date: ${today}`, 20, 35);
    doc.text(`Physician: ${user?.name || "Dr."} ${user?.specialty ? `(${user.specialty})` : ''}`, 20, 40);

    // Patient Info
    doc.setDrawColor(200, 200, 200);
    doc.line(20, 45, 190, 45);
    
    doc.setFontSize(14);
    doc.setTextColor(30, 30, 30);
    doc.text("Patient Information", 20, 55);
    
    doc.setFontSize(11);
    doc.text(`Name: ${result.patientName}`, 20, 65);
    doc.text(`Age: ${result.patientAge}`, 20, 72);
    doc.text(`Gender: ${result.patientGender.charAt(0).toUpperCase() + result.patientGender.slice(1)}`, 20, 79);
    
    // Results
    doc.line(20, 85, 190, 85);
    doc.setFontSize(16);
    doc.setTextColor(30, 30, 30);
    doc.text("Diagnostic Results", 20, 95);
    
    const isAnemic = result.classification === "anemic";
    doc.setFontSize(14);
    doc.setTextColor(isAnemic ? 220 : 34, isAnemic ? 38 : 197, isAnemic ? 38 : 94);
    doc.text(`Classification: ${isAnemic ? "ANEMIC" : "NON-ANEMIC"}`, 20, 105);
    
    doc.setFontSize(11);
    doc.setTextColor(50, 50, 50);
    doc.text(`Confidence Score: ${(result.confidenceScore * 100).toFixed(1)}%`, 20, 115);
    doc.text(`Risk Level: ${result.riskLevel.toUpperCase()}`, 20, 122);
    if (result.hemoglobinEstimate) {
      doc.text(`Estimated Hemoglobin: ${result.hemoglobinEstimate.toFixed(1)} g/dL`, 20, 129);
    }
    
    // Branch Scores
    if (result.branchScores) {
      doc.line(20, 135, 190, 135);
      doc.setFontSize(14);
      doc.setTextColor(30, 30, 30);
      doc.text("OMBCNN Feature Analysis", 20, 145);
      
      doc.setFontSize(11);
      doc.text(`Vascular Branch: ${(result.branchScores.vascularBranch * 100).toFixed(1)}%`, 20, 155);
      doc.text(`Optic Disc Branch: ${(result.branchScores.opticDiscBranch * 100).toFixed(1)}%`, 20, 162);
      doc.text(`Texture Branch: ${(result.branchScores.textureBranch * 100).toFixed(1)}%`, 20, 169);
      doc.text(`Color Branch: ${(result.branchScores.colorBranch * 100).toFixed(1)}%`, 20, 176);
    }
    
    // Recommendations
    if (result.recommendations && result.recommendations.length > 0) {
      doc.line(20, 185, 190, 185);
      doc.setFontSize(14);
      doc.setTextColor(30, 30, 30);
      doc.text("Clinical Recommendations", 20, 195);
      
      doc.setFontSize(10);
      let y = 205;
      result.recommendations.forEach((rec, i) => {
        const lines = doc.splitTextToSize(`• ${rec}`, 160);
        doc.text(lines, 25, y);
        y += (lines.length * 6);
      });
    }
    
    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Generated by RetinaScreen AI System - For clinical decision support only.", 105, 285, { align: "center" });
    
    doc.save(`RetinaScreen-${result.patientName.replace(/\s+/g, '-')}.pdf`);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">New Analysis</h1>
        {result && (
          <Button variant="outline" onClick={resetForm} className="gap-2">
            <RefreshCw size={16} /> New Patient
          </Button>
        )}
      </div>

      {!result ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle>Patient Information</CardTitle>
              <CardDescription>Enter details for the current scan.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="patientName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Patient Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="patientAge"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Age</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="patientGender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select gender" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="previousReportDetails"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Clinical Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Relevant medical history, previous Hb levels..." 
                            className="resize-none h-24" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full mt-6" 
                    disabled={createAnalysisMutation.isPending || !imageFile}
                  >
                    {createAnalysisMutation.isPending ? (
                      <span className="flex items-center gap-2">
                        <Activity className="animate-spin" size={18} /> Processing OMBCNN...
                      </span>
                    ) : (
                      "Run Analysis"
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Retinal Fundus Image</CardTitle>
              <CardDescription>Upload high-resolution scan (JPEG/PNG, max 10MB)</CardDescription>
            </CardHeader>
            <CardContent>
              <div 
                className={`border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center transition-colors ${
                  isDragging ? "border-primary bg-primary/5" : "border-slate-300 hover:border-primary/50"
                } ${imagePreview ? "border-none p-0 overflow-hidden" : "h-64"}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => !imagePreview && fileInputRef.current?.click()}
              >
                {imagePreview ? (
                  <div className="relative w-full group">
                    <img src={imagePreview} alt="Preview" className="w-full h-auto rounded-lg object-contain max-h-[400px]" />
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
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept={ACCEPTED_IMAGE_TYPES.join(",")} 
                  onChange={(e) => e.target.files && e.target.files[0] && handleImageUpload(e.target.files[0])}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* RESULTS VIEW */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Card className="lg:col-span-2 border-primary/20 shadow-md">
            <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-2xl flex items-center gap-2">
                    Analysis Results
                    {result.classification === 'anemic' ? (
                      <Badge className="bg-red-100 text-red-800 hover:bg-red-100 border-red-200">ANEMIC</Badge>
                    ) : (
                      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200">NON-ANEMIC</Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Patient: {result.patientName} ({result.patientAge}y, {result.patientGender})
                  </CardDescription>
                </div>
                <Button variant="outline" onClick={generatePDF} className="gap-2">
                  <Download size={16} /> Download PDF
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 border">
                  <div className="text-sm font-medium text-slate-500 mb-1">Confidence Score</div>
                  <div className="text-3xl font-bold">{(result.confidenceScore * 100).toFixed(1)}%</div>
                  <Progress value={result.confidenceScore * 100} className="h-2 mt-2" 
                    // @ts-ignore custom style
                    style={{"--progress-background": result.classification === 'anemic' ? "hsl(var(--chart-1))" : "hsl(var(--chart-2))"}}
                  />
                </div>
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 border">
                  <div className="text-sm font-medium text-slate-500 mb-1">Risk Level</div>
                  <div className="text-xl font-bold flex items-center gap-2 mt-1">
                    {result.riskLevel === 'high' && <AlertTriangle className="text-red-500" />}
                    {result.riskLevel === 'moderate' && <AlertCircle className="text-amber-500" />}
                    {(result.riskLevel === 'low' || result.riskLevel === 'safe') && <CheckCircle className="text-green-500" />}
                    <span className="capitalize">{result.riskLevel}</span>
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 border">
                  <div className="text-sm font-medium text-slate-500 mb-1">Est. Hemoglobin</div>
                  <div className="text-3xl font-bold">
                    {result.hemoglobinEstimate ? `${result.hemoglobinEstimate.toFixed(1)} ` : 'N/A'}
                    {result.hemoglobinEstimate && <span className="text-base font-normal text-slate-500">g/dL</span>}
                  </div>
                </div>
              </div>

              {result.branchScores && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">OMBCNN Feature Branches</h3>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Vascular Pattern</span>
                        <span className="font-medium">{(result.branchScores.vascularBranch * 100).toFixed(0)}%</span>
                      </div>
                      <Progress value={result.branchScores.vascularBranch * 100} className="h-1.5" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Optic Disc Pallor</span>
                        <span className="font-medium">{(result.branchScores.opticDiscBranch * 100).toFixed(0)}%</span>
                      </div>
                      <Progress value={result.branchScores.opticDiscBranch * 100} className="h-1.5" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Retinal Texture</span>
                        <span className="font-medium">{(result.branchScores.textureBranch * 100).toFixed(0)}%</span>
                      </div>
                      <Progress value={result.branchScores.textureBranch * 100} className="h-1.5" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Color Histogram</span>
                        <span className="font-medium">{(result.branchScores.colorBranch * 100).toFixed(0)}%</span>
                      </div>
                      <Progress value={result.branchScores.colorBranch * 100} className="h-1.5" />
                    </div>
                  </div>
                </div>
              )}

              {result.recommendations && result.recommendations.length > 0 && (
                <div>
                  <Separator className="my-4" />
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <FileText size={18} /> Clinical Recommendations
                  </h3>
                  <ul className="space-y-2">
                    {result.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <div className="mt-1 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-lg">Analyzed Image</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md overflow-hidden border">
                <img 
                  src={result.gradcamData ? `data:image/jpeg;base64,${result.gradcamData}` : `data:image/jpeg;base64,${result.imageData}`} 
                  alt="Retinal Fundus" 
                  className="w-full h-auto"
                />
              </div>
              {result.gradcamData && (
                <p className="text-xs text-center text-slate-500 mt-2">
                  Grad-CAM Attention Map Overlay
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
