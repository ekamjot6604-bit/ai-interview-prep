import { Router, type IRouter } from "express";
import { eq, desc, avg, count } from "drizzle-orm";
import { db, sessionsTable, questionsTable, answersTable } from "@workspace/db";
import {
  CreateSessionBody,
  UpdateSessionBody,
  GetSessionParams,
  UpdateSessionParams,
  GetSessionReportParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sessions", async (_req, res): Promise<void> => {
  const sessions = await db
    .select()
    .from(sessionsTable)
    .orderBy(desc(sessionsTable.createdAt));
  res.json(sessions);
});

router.post("/sessions", async (req, res): Promise<void> => {
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [session] = await db
    .insert(sessionsTable)
    .values({
      jobRole: parsed.data.jobRole,
      difficulty: parsed.data.difficulty,
      sessionType: parsed.data.sessionType,
      totalQuestions: parsed.data.totalQuestions,
      status: "active",
      answeredQuestions: 0,
    })
    .returning();

  res.status(201).json(session);
});

router.get("/sessions/:id", async (req, res): Promise<void> => {
  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid session ID" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const questions = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.sessionId, session.id))
    .orderBy(questionsTable.orderIndex);

  const questionIds = questions.map((q) => q.id);
  let answers: typeof answersTable.$inferSelect[] = [];
  if (questionIds.length > 0) {
    answers = await db
      .select()
      .from(answersTable)
      .where(eq(answersTable.sessionId, session.id));
  }

  const answersMap = new Map(answers.map((a) => [a.questionId, a]));

  const questionsWithAnswers = questions.map((q) => ({
    ...q,
    answer: answersMap.get(q.id) ?? null,
  }));

  res.json({ ...session, questions: questionsWithAnswers });
});

router.patch("/sessions/:id", async (req, res): Promise<void> => {
  const params = UpdateSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid session ID" });
    return;
  }

  const parsed = UpdateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) {
    updateData.status = parsed.data.status;
    if (parsed.data.status === "completed") {
      updateData.completedAt = new Date();
    }
  }
  if (parsed.data.totalScore !== undefined)
    updateData.totalScore = parsed.data.totalScore;
  if (parsed.data.durationSeconds !== undefined)
    updateData.durationSeconds = parsed.data.durationSeconds;

  const [updated] = await db
    .update(sessionsTable)
    .set(updateData)
    .where(eq(sessionsTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(updated);
});

router.get("/sessions/:id/report", async (req, res): Promise<void> => {
  const params = GetSessionReportParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid session ID" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const questions = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.sessionId, session.id))
    .orderBy(questionsTable.orderIndex);

  const answers = await db
    .select()
    .from(answersTable)
    .where(eq(answersTable.sessionId, session.id));

  const answersMap = new Map(answers.map((a) => [a.questionId, a]));

  const scores = answers
    .map((a) => a.score)
    .filter((s): s is number => s !== null && s !== undefined);
  const grammarScores = answers
    .map((a) => a.grammarScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const clarityScores = answers
    .map((a) => a.clarityScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const relevanceScores = answers
    .map((a) => a.relevanceScore)
    .filter((s): s is number => s !== null && s !== undefined);
  const confidenceScores = answers
    .map((a) => a.confidenceScore)
    .filter((s): s is number => s !== null && s !== undefined);

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const totalScore =
    session.totalScore ?? (scores.length > 0 ? avg(scores) : 0);

  const strengthsList: string[] = [];
  const weaknessesList: string[] = [];
  answers.forEach((a) => {
    if (a.strengths) strengthsList.push(a.strengths);
    if (a.weaknesses) weaknessesList.push(a.weaknesses);
  });

  const improvementPriorities: string[] = [];
  if (avg(grammarScores) < 60) improvementPriorities.push("Grammar and sentence structure");
  if (avg(clarityScores) < 60) improvementPriorities.push("Answer clarity and communication");
  if (avg(relevanceScores) < 60) improvementPriorities.push("Relevance to the question");
  if (avg(confidenceScores) < 60) improvementPriorities.push("Confidence and delivery");
  if (improvementPriorities.length === 0) improvementPriorities.push("Continue practicing to maintain your strong performance");

  const questionBreakdown = questions.map((q) => {
    const answer = answersMap.get(q.id);
    return {
      questionText: q.text,
      questionType: q.type,
      score: answer?.score ?? 0,
      keyFeedback: answer?.keyPointsFeedback ?? "No feedback available",
    };
  });

  res.json({
    sessionId: session.id,
    jobRole: session.jobRole,
    difficulty: session.difficulty,
    totalScore,
    totalQuestions: session.totalQuestions,
    answeredQuestions: session.answeredQuestions,
    durationSeconds: session.durationSeconds,
    averageGrammarScore: avg(grammarScores),
    averageClarityScore: avg(clarityScores),
    averageRelevanceScore: avg(relevanceScores),
    averageConfidenceScore: avg(confidenceScores),
    topStrengths: strengthsList.slice(0, 3),
    topWeaknesses: weaknessesList.slice(0, 3),
    improvementPriorities,
    questionBreakdown,
  });
});

export default router;
