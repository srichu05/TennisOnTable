import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  Calendar
} from "lucide-react";
import { useState } from "react";

const reportTypes = [
  { id: "results", name: "Tournament Results", icon: FileText, description: "Complete results and standings" },
  { id: "statistics", name: "Player Statistics", icon: BarChart3, description: "Performance metrics and analytics" },
  { id: "certificates", name: "Certificates", icon: Award, description: "Winner and participation certificates" },
];

const tournaments = [
  { id: "1", name: "Summer Championship 2024" },
  { id: "2", name: "Spring Open 2024" },
  { id: "3", name: "Winter League 2023" },
];

export default function Reports() {
  const [selectedTournament, setSelectedTournament] = useState("");
  const [selectedReport, setSelectedReport] = useState("");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });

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
                        {tournament.name}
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
                  <Label>Start Date</Label>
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
                  <Label>End Date</Label>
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

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button className="flex-1">
                  <Download className="mr-2 h-4 w-4" />
                  Generate PDF
                </Button>
                <Button variant="outline" className="flex-1">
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
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Summer Championship Results</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Generated 2 hours ago</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Player Statistics Q2</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Generated 1 day ago</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Spring Open Certificates</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Generated 3 days ago</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
