import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, sessionsTable, questionsTable, answersTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const allSessions = await db
    .select()
    .from(sessionsTable)
    .orderBy(desc(sessionsTable.createdAt));

  const completedSessions = allSessions.filter((s) => s.status === "completed");
  const scores = completedSessions
    .map((s) => s.totalScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  const allAnswers = await db.select().from(answersTable);
  const confidenceScores = allAnswers
    .map((a) => a.confidenceScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgConfidence =
    confidenceScores.length > 0
      ? confidenceScores.reduce((a, b) => a + b, 0) / confidenceScores.length
      : 0;

  const totalQuestionsAnswered = allAnswers.length;

  const roleMap = new Map<string, { total: number; count: number }>();
  completedSessions.forEach((s) => {
    if (s.totalScore !== null && s.totalScore !== undefined) {
      const existing = roleMap.get(s.jobRole) ?? { total: 0, count: 0 };
      roleMap.set(s.jobRole, {
        total: existing.total + s.totalScore,
        count: existing.count + 1,
      });
    }
  });

  const scoreByRole = Array.from(roleMap.entries()).map(([jobRole, data]) => ({
    jobRole,
    averageScore: data.total / data.count,
    sessionCount: data.count,
  }));

  const bestRole =
    scoreByRole.length > 0
      ? scoreByRole.sort((a, b) => b.averageScore - a.averageScore)[0].jobRole
      : null;

  const questions = await db.select().from(questionsTable);
  const questionTypeMap = new Map(questions.map((q) => [q.id, q.type]));

  const qtMap = new Map<string, { total: number; count: number }>();
  allAnswers.forEach((a) => {
    if (a.score !== null && a.score !== undefined) {
      const qType = questionTypeMap.get(a.questionId) ?? "behavioral";
      const existing = qtMap.get(qType) ?? { total: 0, count: 0 };
      qtMap.set(qType, {
        total: existing.total + a.score,
        count: existing.count + 1,
      });
    }
  });

  const scoreByQuestionType = Array.from(qtMap.entries()).map(
    ([questionType, data]) => ({
      questionType,
      averageScore: data.total / data.count,
      count: data.count,
    })
  );

  res.json({
    totalSessions: allSessions.length,
    completedSessions: completedSessions.length,
    averageScore: avgScore,
    averageConfidence: avgConfidence,
    totalQuestionsAnswered,
    bestRole,
    recentSessions: allSessions.slice(0, 5),
    scoreByRole,
    scoreByQuestionType,
  });
});

router.get("/dashboard/progress", async (_req, res): Promise<void> => {
  const sessions = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.status, "completed"))
    .orderBy(sessionsTable.completedAt);

  const progressPoints = sessions
    .filter((s) => s.totalScore !== null && s.completedAt !== null)
    .map((s) => ({
      date: s.completedAt!.toISOString().split("T")[0],
      score: s.totalScore!,
      sessionId: s.id,
      jobRole: s.jobRole,
    }));

  res.json(progressPoints);
});

router.get("/dashboard/weak-areas", async (_req, res): Promise<void> => {
  const allAnswers = await db.select().from(answersTable);

  if (allAnswers.length === 0) {
    res.json({
      weakAreas: [],
      recommendations: ["Complete at least one practice session to get personalized recommendations."],
      suggestedPracticeRoles: ["Software Engineer", "Data Analyst", "Product Manager"],
    });
    return;
  }

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 100;

  const grammarScores = allAnswers
    .map((a) => a.grammarScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const clarityScores = allAnswers
    .map((a) => a.clarityScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const relevanceScores = allAnswers
    .map((a) => a.relevanceScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const confidenceScores = allAnswers
    .map((a) => a.confidenceScore)
    .filter((s): s is number => s !== null && s !== undefined);

  const areas = [
    {
      area: "Grammar & Structure",
      averageScore: avg(grammarScores),
      description: "How well you structure sentences and avoid grammatical errors",
    },
    {
      area: "Clarity",
      averageScore: avg(clarityScores),
      description: "How clearly and concisely you communicate your ideas",
    },
    {
      area: "Relevance",
      averageScore: avg(relevanceScores),
      description: "How well your answers address the specific question asked",
    },
    {
      area: "Confidence",
      averageScore: avg(confidenceScores),
      description: "The confidence level conveyed through your responses",
    },
  ].sort((a, b) => a.averageScore - b.averageScore);

  const weakAreas = areas.filter((a) => a.averageScore < 70);
  const recommendations: string[] = [];

  if (avg(grammarScores) < 70) {
    recommendations.push("Practice using the STAR (Situation, Task, Action, Result) method for structured responses");
  }
  if (avg(clarityScores) < 70) {
    recommendations.push("Work on being more concise — aim for answers under 2 minutes");
  }
  if (avg(relevanceScores) < 70) {
    recommendations.push("Before answering, pause to identify exactly what the question is asking");
  }
  if (avg(confidenceScores) < 70) {
    recommendations.push("Record yourself practicing to improve delivery and reduce filler words");
  }

  if (recommendations.length === 0) {
    recommendations.push("Great performance overall! Keep challenging yourself with harder difficulty levels");
  }

  const sessions = await db.select().from(sessionsTable);
  const roles = [...new Set(sessions.map((s) => s.jobRole))];
  const suggestedPracticeRoles =
    roles.length > 0
      ? roles.slice(0, 3)
      : ["Software Engineer", "Data Analyst", "Product Manager"];

  res.json({
    weakAreas,
    recommendations,
    suggestedPracticeRoles,
  });
});

export default router;
