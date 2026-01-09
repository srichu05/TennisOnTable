import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  BarChart3, 
  Download, 
  FileText, 
  Award,
  Calendar,
  Loader2,
  Check,
  Clock
} from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";

const reportTypes = [
  { id: "results", name: "Tournament Results", icon: FileText, description: "Complete results and standings" },
  { id: "statistics", name: "Player Statistics", icon: BarChart3, description: "Performance metrics and analytics" },
  { id: "certificates", name: "Certificates", icon: Award, description: "Winner and participation certificates" },
];

const tournaments = [
  { id: "1", name: "Summer Championship 2024", status: "active" },
  { id: "2", name: "Spring Open 2024", status: "completed" },
  { id: "3", name: "Winter League 2023", status: "completed" },
];

const recentReports = [
  { id: "r1", name: "Summer Championship Results", type: "results", date: "2 hours ago", status: "ready", size: "2.4 MB" },
  { id: "r2", name: "Player Statistics Q2", type: "statistics", date: "1 day ago", status: "ready", size: "1.8 MB" },
  { id: "r3", name: "Spring Open Certificates", type: "certificates", date: "3 days ago", status: "ready", size: "5.2 MB" },
];

export default function Reports() {
  const { toast } = useToast();
  const [selectedTournament, setSelectedTournament] = useState("");
  const [selectedReport, setSelectedReport] = useState("");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);

  const handleGeneratePDF = async () => {
    if (!selectedTournament || !selectedReport) {
      toast({
        title: "Missing Selection",
        description: "Please select a tournament and report type.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(0);

    // Simulate progress
    const interval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 10;
      });
    }, 200);

    setTimeout(() => {
      clearInterval(interval);
      setGenerationProgress(100);
      setIsGenerating(false);
      toast({
        title: "Report Generated",
        description: "Your PDF report has been generated and is ready for download.",
      });
    }, 2500);
  };

  const handleExportCSV = () => {
    if (!selectedTournament || !selectedReport) {
      toast({
        title: "Missing Selection",
        description: "Please select a tournament and report type.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "CSV Exported",
      description: "Your data has been exported to CSV format.",
    });
  };

  const getReportIcon = (type: string) => {
    switch (type) {
      case "results": return FileText;
      case "statistics": return BarChart3;
      case "certificates": return Award;
      default: return FileText;
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">
            Generate and download tournament reports
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Report Configuration */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Generate Report</CardTitle>
              <CardDescription>Select options to generate your report</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Tournament Selection */}
              <div className="space-y-2">
                <Label>Tournament</Label>
                <Select value={selectedTournament} onValueChange={setSelectedTournament}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a tournament" />
                  </SelectTrigger>
                  <SelectContent>
                    {tournaments.map((tournament) => (
                      <SelectItem key={tournament.id} value={tournament.id}>
                        <div className="flex items-center gap-2">
                          {tournament.name}
                          <Badge variant="outline" className="text-xs">
                            {tournament.status}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Report Type */}
              <div className="space-y-3">
                <Label>Report Type</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {reportTypes.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setSelectedReport(type.id)}
                      className={`p-4 rounded-lg border-2 text-left transition-all ${
                        selectedReport === type.id
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <type.icon className={`h-5 w-5 mb-2 ${selectedReport === type.id ? "text-primary" : "text-muted-foreground"}`} />
                      <p className="font-medium text-sm">{type.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">{type.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Range */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Start Date (Optional)</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="date"
                      className="w-full pl-10 pr-4 py-2 rounded-md border border-input bg-background text-sm"
                      value={dateRange.start}
                      onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>End Date (Optional)</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="date"
                      className="w-full pl-10 pr-4 py-2 rounded-md border border-input bg-background text-sm"
                      value={dateRange.end}
                      onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Generation Progress */}
              {isGenerating && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Generating report...</span>
                    <span>{generationProgress}%</span>
                  </div>
                  <Progress value={generationProgress} className="h-2" />
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button 
                  className="flex-1" 
                  onClick={handleGeneratePDF}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  Generate PDF
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={handleExportCSV}
                  disabled={isGenerating}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Recent Reports */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Reports</CardTitle>
              <CardDescription>Previously generated reports</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentReports.map((report) => {
                  const Icon = getReportIcon(report.type);
                  return (
                    <div key={report.id} className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                      <div className="flex items-start gap-3">
                        <Icon className="h-4 w-4 text-muted-foreground mt-1" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{report.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-xs text-muted-foreground">{report.date}</p>
                            <span className="text-xs text-muted-foreground">•</span>
                            <p className="text-xs text-muted-foreground">{report.size}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Report Templates */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Templates</CardTitle>
            <CardDescription>Common report configurations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Button variant="outline" className="h-auto py-4 flex flex-col items-start gap-2">
                <FileText className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-sm">Full Tournament Report</p>
                  <p className="text-xs text-muted-foreground">Complete results & stats</p>
                </div>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-start gap-2">
                <Award className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-sm">Winner Certificates</p>
                  <p className="text-xs text-muted-foreground">Top 3 certificates</p>
                </div>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-start gap-2">
                <BarChart3 className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-sm">Performance Summary</p>
                  <p className="text-xs text-muted-foreground">All players stats</p>
                </div>
              </Button>
              <Button variant="outline" className="h-auto py-4 flex flex-col items-start gap-2">
                <Clock className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-sm">Match Schedule</p>
                  <p className="text-xs text-muted-foreground">Upcoming matches</p>
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
