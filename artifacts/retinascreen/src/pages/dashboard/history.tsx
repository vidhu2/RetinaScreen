import { useState } from "react";
import { useListAnalyses, useDeleteAnalysis, getListAnalysesQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Search, Trash2, Eye, FileText, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { Analysis } from "@workspace/api-client-react";

export default function DashboardHistory() {
  const [page, setPage] = useState(1);
  const limit = 10;
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedAnalysis, setSelectedAnalysis] = useState<Analysis | null>(null);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useListAnalyses(
    { page, limit },
    { query: { queryKey: getListAnalysesQueryKey({ page, limit }) } }
  );

  const deleteMutation = useDeleteAnalysis();

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this analysis?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({ title: "Analysis deleted" });
            queryClient.invalidateQueries({ queryKey: getListAnalysesQueryKey() });
          },
          onError: () => {
            toast({ title: "Failed to delete", variant: "destructive" });
          }
        }
      );
    }
  };

  // Basic client-side filtering since API doesn't have a search param
  const filteredAnalyses = data?.data.filter(a => 
    a.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.classification.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const totalPages = data ? Math.ceil(data.total / limit) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Analysis History</h1>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search patient..."
            className="pl-8 bg-white"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                    <TableHead>Date</TableHead>
                    <TableHead>Patient Name</TableHead>
                    <TableHead>Age/Gender</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAnalyses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-slate-500">
                        No analyses found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAnalyses.map((analysis) => (
                      <TableRow key={analysis.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSelectedAnalysis(analysis)}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(analysis.createdAt), "MMM d, yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="font-medium">{analysis.patientName}</TableCell>
                        <TableCell>{analysis.patientAge} / {analysis.patientGender.charAt(0).toUpperCase()}</TableCell>
                        <TableCell>
                          {analysis.classification === "anemic" ? (
                            <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100 border-red-200">Anemic</Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200">Non-Anemic</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className={`capitalize font-medium ${
                            analysis.riskLevel === 'high' ? 'text-red-600' :
                            analysis.riskLevel === 'moderate' ? 'text-amber-600' :
                            analysis.riskLevel === 'low' ? 'text-blue-600' : 'text-green-600'
                          }`}>
                            {analysis.riskLevel}
                          </span>
                        </TableCell>
                        <TableCell>{(analysis.confidenceScore * 100).toFixed(1)}%</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setSelectedAnalysis(analysis); }}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={(e) => handleDelete(analysis.id, e)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              
              {/* Pagination */}
              {!searchTerm && data && data.total > limit && (
                <div className="flex items-center justify-between p-4 border-t">
                  <div className="text-sm text-slate-500">
                    Showing {(page - 1) * limit + 1} to {Math.min(page * limit, data.total)} of {data.total} results
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      <ChevronLeft className="h-4 w-4 mr-1" /> Prev
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                      Next <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Details Modal */}
      <Dialog open={!!selectedAnalysis} onOpenChange={(open) => !open && setSelectedAnalysis(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedAnalysis && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl flex items-center gap-2">
                  Analysis Details
                  {selectedAnalysis.classification === 'anemic' ? (
                    <Badge className="bg-red-100 text-red-800 hover:bg-red-100 border-red-200">ANEMIC</Badge>
                  ) : (
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200">NON-ANEMIC</Badge>
                  )}
                </DialogTitle>
                <DialogDescription>
                  Report ID: RS-{selectedAnalysis.id} • {format(new Date(selectedAnalysis.createdAt), "MMMM d, yyyy HH:mm")}
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2">Patient Info</h3>
                    <div className="bg-slate-50 rounded-lg p-4 border">
                      <div className="grid grid-cols-2 gap-y-2 text-sm">
                        <div className="text-slate-500">Name</div>
                        <div className="font-medium text-right">{selectedAnalysis.patientName}</div>
                        <div className="text-slate-500">Age</div>
                        <div className="font-medium text-right">{selectedAnalysis.patientAge}</div>
                        <div className="text-slate-500">Gender</div>
                        <div className="font-medium text-right capitalize">{selectedAnalysis.patientGender}</div>
                      </div>
                      {selectedAnalysis.previousReportDetails && (
                        <div className="mt-3 pt-3 border-t text-sm">
                          <div className="text-slate-500 mb-1">Clinical Notes</div>
                          <div className="text-slate-800">{selectedAnalysis.previousReportDetails}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2">Results</h3>
                    <div className="bg-slate-50 rounded-lg p-4 border grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-xs text-slate-500">Confidence</div>
                        <div className="text-xl font-bold">{(selectedAnalysis.confidenceScore * 100).toFixed(1)}%</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Risk Level</div>
                        <div className="text-lg font-bold capitalize flex items-center gap-1">
                          {selectedAnalysis.riskLevel === 'high' && <AlertTriangle className="h-4 w-4 text-red-500" />}
                          {(selectedAnalysis.riskLevel === 'low' || selectedAnalysis.riskLevel === 'safe') && <CheckCircle className="h-4 w-4 text-green-500" />}
                          {selectedAnalysis.riskLevel}
                        </div>
                      </div>
                      {selectedAnalysis.hemoglobinEstimate && (
                        <div className="col-span-2">
                          <div className="text-xs text-slate-500">Est. Hemoglobin</div>
                          <div className="text-xl font-bold">{selectedAnalysis.hemoglobinEstimate.toFixed(1)} g/dL</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2">Image Scan</h3>
                  <div className="border rounded-lg overflow-hidden bg-black">
                    <img 
                      src={`data:image/jpeg;base64,${selectedAnalysis.gradcamData || selectedAnalysis.imageData}`} 
                      alt="Fundus Scan" 
                      className="w-full h-auto object-contain max-h-[300px] mx-auto"
                    />
                  </div>
                  {selectedAnalysis.gradcamData && (
                    <p className="text-xs text-center text-slate-500 mt-2">Showing Grad-CAM Overlay</p>
                  )}
                </div>
              </div>

              {selectedAnalysis.recommendations && selectedAnalysis.recommendations.length > 0 && (
                <div className="border-t pt-4">
                  <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2">Recommendations</h3>
                  <ul className="space-y-1">
                    {selectedAnalysis.recommendations.map((rec, i) => (
                      <li key={i} className="flex gap-2 text-sm">
                        <div className="mt-1.5 h-1 w-1 rounded-full bg-slate-500 shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
