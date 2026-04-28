import { useLocation } from "wouter";
import { useGetDashboardStats, useGetProgressOverTime, useGetWeakAreas, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { TrendingUp, Target, BookOpen, Award, AlertCircle, ChevronRight, Clock, BarChart2 } from "lucide-react";

function ScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const color = score >= 75 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[-90deg]">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth={6} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <span className="absolute text-sm font-bold" style={{ color }}>{Math.round(score)}</span>
    </div>
  );
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ query: { queryKey: getGetDashboardStatsQueryKey() } });
  const { data: progress, isLoading: progressLoading } = useGetProgressOverTime();
  const { data: weakAreas, isLoading: weakAreasLoading } = useGetWeakAreas();

  const difficultyColor: Record<string, string> = {
    beginner: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    intermediate: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    advanced: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  };

  const typeColor: Record<string, string> = {
    practice: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    mock: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  };

  if (statsLoading) {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 py-10 space-y-6" data-testid="dashboard-loading">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const avgScore = stats?.averageScore ?? 0;
  const totalSessions = stats?.totalSessions ?? 0;
  const completedSessions = stats?.completedSessions ?? 0;
  const totalAnswered = stats?.totalQuestionsAnswered ?? 0;
  const avgConfidence = stats?.averageConfidence ?? 0;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-10 space-y-8" data-testid="dashboard-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Performance Dashboard</h1>
          <p className="text-muted-foreground mt-1">Your interview coaching progress at a glance</p>
        </div>
        <Button onClick={() => setLocation("/")} data-testid="button-new-session">
          New Session
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card data-testid="stat-avg-score">
          <CardContent className="pt-5 pb-4 flex flex-col items-center gap-2">
            <ScoreRing score={avgScore} />
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Score</p>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-sessions">
          <CardContent className="pt-5 pb-4 flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <div className="text-center">
              <p className="text-lg font-bold">{totalSessions}</p>
              <p className="text-xs text-muted-foreground">Total Sessions</p>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-completed">
          <CardContent className="pt-5 pb-4 flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Award className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div className="text-center">
              <p className="text-lg font-bold">{completedSessions}</p>
              <p className="text-xs text-muted-foreground">Completed</p>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-questions">
          <CardContent className="pt-5 pb-4 flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Target className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="text-center">
              <p className="text-lg font-bold">{totalAnswered}</p>
              <p className="text-xs text-muted-foreground">Questions Answered</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Progress Over Time */}
        <Card data-testid="chart-progress">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              Score Progress
            </CardTitle>
            <CardDescription>Your score trajectory over sessions</CardDescription>
          </CardHeader>
          <CardContent>
            {progressLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (progress ?? []).length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
                <BarChart2 className="w-8 h-8 opacity-40" />
                <span>Complete sessions to see your progress</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={progress ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                    labelStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4, fill: "hsl(var(--primary))" }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Score by Role */}
        <Card data-testid="chart-role-scores">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-primary" />
              Score by Role
            </CardTitle>
            <CardDescription>Performance breakdown by job role</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (stats?.scoreByRole ?? []).length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
                <Target className="w-8 h-8 opacity-40" />
                <span>Practice different roles to see comparison</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={stats?.scoreByRole ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="jobRole" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Bar dataKey="averageScore" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weak Areas */}
      {!weakAreasLoading && (weakAreas?.weakAreas ?? []).length > 0 && (
        <Card data-testid="card-weak-areas">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Areas for Improvement
            </CardTitle>
            <CardDescription>Focus your practice here for fastest growth</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(weakAreas?.weakAreas ?? []).map((area) => (
              <div key={area.area} className="space-y-1" data-testid={`weak-area-${area.area}`}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{area.area}</span>
                  <span className="text-muted-foreground">{Math.round(area.averageScore)}/100</span>
                </div>
                <Progress value={area.averageScore} className="h-2" />
                <p className="text-xs text-muted-foreground">{area.description}</p>
              </div>
            ))}
            {(weakAreas?.recommendations ?? []).length > 0 && (
              <div className="mt-4 pt-4 border-t space-y-2">
                <p className="text-sm font-medium">Recommendations</p>
                {(weakAreas?.recommendations ?? []).map((rec, i) => (
                  <p key={i} className="text-sm text-muted-foreground flex gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    <span>{rec}</span>
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Sessions */}
      {(stats?.recentSessions ?? []).length > 0 && (
        <Card data-testid="card-recent-sessions">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              Recent Sessions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(stats?.recentSessions ?? []).map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => session.status === "completed" ? setLocation(`/session/${session.id}/report`) : setLocation(`/session/${session.id}`)}
                data-testid={`session-row-${session.id}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{session.jobRole}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${difficultyColor[session.difficulty] ?? ""}`}>
                      {session.difficulty}
                    </span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${typeColor[session.sessionType] ?? ""}`}>
                      {session.sessionType}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {session.answeredQuestions}/{session.totalQuestions} questions
                    {session.status === "completed" && session.totalScore !== undefined && session.totalScore !== null && (
                      <span className="ml-2 font-medium text-foreground">Score: {Math.round(session.totalScore)}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${session.status === "completed" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"}`}>
                    {session.status}
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {totalSessions === 0 && (
        <Card className="border-dashed" data-testid="card-empty-dashboard">
          <CardContent className="py-12 flex flex-col items-center gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">No sessions yet</p>
              <p className="text-sm text-muted-foreground mt-1">Start your first practice session to see your progress here</p>
            </div>
            <Button onClick={() => setLocation("/")} data-testid="button-start-first">
              Start Practice Session
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
