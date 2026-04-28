import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, questionsTable, sessionsTable } from "@workspace/db";
import {
  GenerateQuestionsBody,
  GenerateFollowUpBody,
  GenerateFollowUpParams,
} from "@workspace/api-zod";
import {
  generateInterviewQuestions,
  generateFollowUpQuestion,
} from "../../lib/ai";

const router: IRouter = Router();

router.post("/questions/generate", async (req, res): Promise<void> => {
  const parsed = GenerateQuestionsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { sessionId, jobRole, difficulty, count, questionTypes } = parsed.data;

  const generated = await generateInterviewQuestions(
    jobRole,
    difficulty,
    count,
    questionTypes ?? undefined
  );

  const questionsToInsert = generated.map((q, i) => ({
    sessionId,
    text: q.text,
    type: q.type,
    orderIndex: i,
    isFollowUp: false,
    parentQuestionId: null,
  }));

  const insertedQuestions = await db
    .insert(questionsTable)
    .values(questionsToInsert)
    .returning();

  res.json(insertedQuestions);
});

router.post("/questions/:id/followup", async (req, res): Promise<void> => {
  const params = GenerateFollowUpParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid question ID" });
    return;
  }

  const parsed = GenerateFollowUpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [parentQuestion] = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.id, params.data.id));

  if (!parentQuestion) {
    res.status(404).json({ error: "Parent question not found" });
    return;
  }

  const generated = await generateFollowUpQuestion(
    parsed.data.jobRole,
    parentQuestion.text,
    parsed.data.previousAnswer
  );

  const existingCount = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.sessionId, parsed.data.sessionId));

  const [insertedQuestion] = await db
    .insert(questionsTable)
    .values({
      sessionId: parsed.data.sessionId,
      text: generated.text,
      type: generated.type,
      orderIndex: existingCount.length,
      isFollowUp: true,
      parentQuestionId: params.data.id,
    })
    .returning();

  res.json(insertedQuestion);
});

export default router;
