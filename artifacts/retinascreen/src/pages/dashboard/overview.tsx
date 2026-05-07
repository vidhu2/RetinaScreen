import { useGetDashboardStats, useGetDashboardTrend, useGetRiskDistribution, useGetRecentAnalyses, getGetDashboardStatsQueryKey, getGetDashboardTrendQueryKey, getGetRiskDistributionQueryKey, getGetRecentAnalysesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, AlertTriangle, CheckCircle, FileText, ArrowRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";

const RISK_COLORS = {
  high: "hsl(var(--chart-1))",
  moderate: "hsl(var(--chart-3))",
  low: "hsl(var(--chart-4))",
  safe: "hsl(var(--chart-2))",
};

const RISK_LABELS = {
  high: "Highly Affected",
  moderate: "Moderate Impact",
  low: "Low Impact",
  safe: "Safe",
};

export default function DashboardOverview() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ query: { queryKey: getGetDashboardStatsQueryKey() } });
  const { data: trendData, isLoading: trendLoading } = useGetDashboardTrend({ query: { queryKey: getGetDashboardTrendQueryKey() } });
  const { data: riskData, isLoading: riskLoading } = useGetRiskDistribution({ query: { queryKey: getGetRiskDistributionQueryKey() } });
  const { data: recentAnalyses, isLoading: recentLoading } = useGetRecentAnalyses({ query: { queryKey: getGetRecentAnalysesQueryKey() } });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Overview</h1>
        <Link href="/dashboard/analysis">
          <Button className="gap-2">
            <Activity size={16} /> New Analysis
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Analyses</CardTitle>
            <FileText className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{stats?.totalAnalyses || 0}</div>
            )}
            <p className="text-xs text-slate-500 mt-1">Lifetime</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Risk Cases</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{stats?.highRiskCases || 0}</div>
            )}
            <p className="text-xs text-slate-500 mt-1">Requires immediate attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Risk/Safe</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{(stats?.lowRiskCases || 0) + (riskData?.items.find((i: any) => i.riskLevel === 'safe')?.count || 0)}</div>
            )}
            <p className="text-xs text-slate-500 mt-1">Routine monitoring</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Confidence</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{((stats?.averageProbabilityScore || 0) * 100).toFixed(1)}%</div>
            )}
            <p className="text-xs text-slate-500 mt-1">Model certainty</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Weekly Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {trendLoading ? (
              <div className="h-full flex items-center justify-center"><Skeleton className="h-[250px] w-full" /></div>
            ) : trendData?.points && trendData.points.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData.points} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={(val) => format(new Date(val), 'MMM d')} axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <RechartsTooltip 
                    cursor={{ fill: '#f1f5f9' }} 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <Bar dataKey="anemicCount" name="Anemic" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  <Bar dataKey="nonAnemicCount" name="Non-Anemic" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500">No trend data available</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Risk Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {riskLoading ? (
              <div className="h-full flex items-center justify-center"><Skeleton className="h-[250px] w-[250px] rounded-full" /></div>
            ) : riskData?.items && riskData.items.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskData.items.map((item: any) => ({ ...item, name: RISK_LABELS[item.riskLevel as keyof typeof RISK_LABELS] || item.riskLevel }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="count"
                  >
                    {riskData.items.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={RISK_COLORS[entry.riskLevel as keyof typeof RISK_COLORS] || '#ccc'} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number, name: string, props: any) => [`${value} (${props.payload.percentage.toFixed(1)}%)`, name]}
                  />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ paddingTop: '20px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500">No risk data available</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Analyses</CardTitle>
          <Link href="/dashboard/history">
            <Button variant="ghost" size="sm" className="gap-1 text-primary">
              View All <ArrowRight size={14} />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : recentAnalyses && recentAnalyses.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Confidence</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentAnalyses.map((analysis) => (
                    <TableRow key={analysis.id}>
                      <TableCell>{format(new Date(analysis.createdAt), 'MMM d, yyyy')}</TableCell>
                      <TableCell className="font-medium">{analysis.patientName}</TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={
                            analysis.riskLevel === 'high' ? 'bg-red-50 text-red-700 border-red-200' : 
                            analysis.riskLevel === 'moderate' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            analysis.riskLevel === 'low' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            'bg-green-50 text-green-700 border-green-200'
                          }
                        >
                          {RISK_LABELS[analysis.riskLevel as keyof typeof RISK_LABELS] || analysis.riskLevel}
                        </Badge>
                      </TableCell>
                      <TableCell>{(analysis.confidenceScore * 100).toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-6 text-slate-500">
              No recent analyses found.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
