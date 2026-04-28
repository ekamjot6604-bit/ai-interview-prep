import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, answersTable, sessionsTable, questionsTable } from "@workspace/db";
import {
  SubmitAnswerBody,
  GetAnswerParams,
  TranscribeAudioBody,
} from "@workspace/api-zod";
import { analyzeAnswer, transcribeAudio } from "../../lib/ai";

const router: IRouter = Router();

router.post("/answers/transcribe", async (req, res): Promise<void> => {
  const parsed = TranscribeAudioBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const audioBuffer = Buffer.from(parsed.data.audio, "base64");
  const text = await transcribeAudio(audioBuffer);
  res.json({ text });
});

router.post("/answers", async (req, res): Promise<void> => {
  const parsed = SubmitAnswerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    questionId,
    sessionId,
    text,
    inputMethod,
    timeTakenSeconds,
    jobRole,
    questionText,
  } = parsed.data;

  const feedback = await analyzeAnswer(jobRole, questionText, text);

  const [answer] = await db
    .insert(answersTable)
    .values({
      questionId,
      sessionId,
      text,
      inputMethod,
      timeTakenSeconds: timeTakenSeconds ?? null,
      score: feedback.score,
      grammarScore: feedback.grammarScore,
      clarityScore: feedback.clarityScore,
      relevanceScore: feedback.relevanceScore,
      confidenceScore: feedback.confidenceScore,
      grammarFeedback: feedback.grammarFeedback,
      clarityFeedback: feedback.clarityFeedback,
      keyPointsFeedback: feedback.keyPointsFeedback,
      improvementSuggestions: feedback.improvementSuggestions,
      betterPhrasingExamples: feedback.betterPhrasingExamples,
      strengths: feedback.strengths,
      weaknesses: feedback.weaknesses,
      idealAnswer: feedback.idealAnswer,
      fillerWords: feedback.fillerWords,
    })
    .returning();

  const answeredCount = await db
    .select()
    .from(answersTable)
    .where(eq(answersTable.sessionId, sessionId));

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));

  const scores = answeredCount
    .map((a) => a.score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgScore =
    scores.length > 0
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null;

  await db
    .update(sessionsTable)
    .set({
      answeredQuestions: answeredCount.length,
      totalScore: avgScore,
    })
    .where(eq(sessionsTable.id, sessionId));

  res.status(201).json(answer);
});

router.get("/answers/:id", async (req, res): Promise<void> => {
  const params = GetAnswerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid answer ID" });
    return;
  }

  const [answer] = await db
    .select()
    .from(answersTable)
    .where(eq(answersTable.id, params.data.id));

  if (!answer) {
    res.status(404).json({ error: "Answer not found" });
    return;
  }

  res.json(answer);
});

export default router;
