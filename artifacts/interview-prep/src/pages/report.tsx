import { useParams, useLocation } from "wouter";
import {
  useGetSessionReport,
  useGetSession,
  getGetSessionQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from "recharts";
import {
  CheckCircle,
  AlertTriangle,
  Lightbulb,
  TrendingUp,
  MessageSquare,
  RotateCcw,
  Home,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useState } from "react";

function ScoreCircle({ score, label, size = 72 }: { score: number; label: string; size?: number }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 75 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="rotate-[-90deg]">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth={5} />
          <circle
            cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold" style={{ color }}>
          {Math.round(score)}
        </span>
      </div>
      <span className="text-xs text-muted-foreground text-center leading-tight">{label}</span>
    </div>
  );
}

function QuestionBreakdownCard({ item, index }: { item: any; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const score = item.score ?? 0;

  return (
    <Card data-testid={`breakdown-card-${index}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{item.questionType}</span>
            <CardTitle className="text-sm font-medium leading-snug mt-0.5">{item.questionText}</CardTitle>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${score >= 75 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : score >= 50 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
              {Math.round(score)}/100
            </span>
            {item.keyFeedback && (
              <button onClick={() => setExpanded((v) => !v)} className="text-muted-foreground hover:text-foreground transition-colors">
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      </CardHeader>
      {expanded && item.keyFeedback && (
        <CardContent className="pt-0 pb-4">
          <p className="text-sm text-muted-foreground leading-relaxed">{item.keyFeedback}</p>
        </CardContent>
      )}
    </Card>
  );
}

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const sessionId = Number(id);

  const { data: session, isLoading: sessionLoading } = useGetSession(sessionId, {
    query: { queryKey: getGetSessionQueryKey(sessionId) },
  });
  const { data: report, isLoading: reportLoading } = useGetSessionReport(sessionId);

  if (sessionLoading || reportLoading) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-10 space-y-6" data-testid="report-loading">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!session || !report) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-20 text-center" data-testid="report-not-found">
        <p className="text-muted-foreground">Report not found or session is still in progress.</p>
        <Button className="mt-4" onClick={() => setLocation("/")}>Go Home</Button>
      </div>
    );
  }

  const overallScore = report.totalScore ?? 0;
  const scoreLabel = overallScore >= 80 ? "Excellent" : overallScore >= 65 ? "Good" : overallScore >= 50 ? "Fair" : "Needs Work";
  const scoreColor = overallScore >= 80 ? "text-green-600" : overallScore >= 65 ? "text-amber-600" : overallScore >= 50 ? "text-orange-500" : "text-red-500";

  const radarData = [
    { subject: "Grammar", score: report.averageGrammarScore ?? 0 },
    { subject: "Clarity", score: report.averageClarityScore ?? 0 },
    { subject: "Relevance", score: report.averageRelevanceScore ?? 0 },
    { subject: "Confidence", score: report.averageConfidenceScore ?? 0 },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-10 space-y-8" data-testid="report-page">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Session Report</h1>
          <p className="text-muted-foreground mt-1">
            {report.jobRole} · {report.difficulty} · {report.answeredQuestions}/{report.totalQuestions} answered
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setLocation("/")} data-testid="button-new-session">
            <RotateCcw className="w-4 h-4 mr-1.5" />New
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setLocation("/dashboard")} data-testid="button-dashboard">
            <Home className="w-4 h-4 mr-1.5" />Dashboard
          </Button>
        </div>
      </div>

      {/* Overall Score */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent" data-testid="overall-score-card">
        <CardContent className="pt-6 pb-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="text-center">
              <div className="text-5xl font-bold tracking-tight" style={{ color: "hsl(var(--primary))" }}>
                {Math.round(overallScore)}
              </div>
              <div className={`text-sm font-semibold mt-1 ${scoreColor}`}>{scoreLabel}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Overall Score / 100</div>
            </div>
            <div className="flex-1 w-full">
              <ResponsiveContainer width="100%" height={180}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Radar name="Score" dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3 mt-4 pt-4 border-t">
            <ScoreCircle score={report.averageGrammarScore ?? 0} label="Grammar" size={60} />
            <ScoreCircle score={report.averageClarityScore ?? 0} label="Clarity" size={60} />
            <ScoreCircle score={report.averageRelevanceScore ?? 0} label="Relevance" size={60} />
            <ScoreCircle score={report.averageConfidenceScore ?? 0} label="Confidence" size={60} />
          </div>
        </CardContent>
      </Card>

      {/* Key Strengths */}
      {(report.topStrengths ?? []).length > 0 && (
        <Card data-testid="key-strengths">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle className="w-4 h-4" />
              Key Strengths
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {(report.topStrengths ?? []).map((s, i) => (
              <p key={i} className="text-sm text-muted-foreground flex gap-2">
                <span className="text-green-500 mt-0.5">•</span><span>{s}</span>
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Weaknesses */}
      {(report.topWeaknesses ?? []).length > 0 && (
        <Card data-testid="top-weaknesses">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertTriangle className="w-4 h-4" />
              Areas of Weakness
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {(report.topWeaknesses ?? []).map((w, i) => (
              <p key={i} className="text-sm text-muted-foreground flex gap-2">
                <span className="text-red-400 mt-0.5">•</span><span>{w}</span>
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Improvement Priorities */}
      {(report.improvementPriorities ?? []).length > 0 && (
        <Card data-testid="improvement-priorities">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Lightbulb className="w-4 h-4" />
              Improvement Priorities
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {(report.improvementPriorities ?? []).map((p, i) => (
              <p key={i} className="text-sm text-muted-foreground flex gap-2">
                <span className="text-amber-500 mt-0.5">{i + 1}.</span><span>{p}</span>
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Per-Question Breakdown */}
      {(report.questionBreakdown ?? []).length > 0 && (
        <div className="space-y-3" data-testid="question-breakdown">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            Question-by-Question Breakdown
          </h2>
          {(report.questionBreakdown ?? []).map((item, i) => (
            <QuestionBreakdownCard key={i} item={item} index={i} />
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button className="flex-1" onClick={() => setLocation("/")} data-testid="button-practice-again">
          <RotateCcw className="w-4 h-4 mr-1.5" />Practice Again
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => setLocation("/dashboard")} data-testid="button-view-dashboard">
          <TrendingUp className="w-4 h-4 mr-1.5" />View Progress
        </Button>
      </div>
    </div>
  );
}
