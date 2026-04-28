import {
  pgTable,
  serial,
  text,
  integer,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { sessionsTable } from "./sessions";
import { questionsTable } from "./questions";

export const answersTable = pgTable("answers", {
  id: serial("id").primaryKey(),
  questionId: integer("question_id")
    .notNull()
    .references(() => questionsTable.id, { onDelete: "cascade" }),
  sessionId: integer("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  inputMethod: text("input_method").notNull().default("text"),
  score: real("score"),
  grammarScore: real("grammar_score"),
  clarityScore: real("clarity_score"),
  relevanceScore: real("relevance_score"),
  confidenceScore: real("confidence_score"),
  grammarFeedback: text("grammar_feedback"),
  clarityFeedback: text("clarity_feedback"),
  keyPointsFeedback: text("key_points_feedback"),
  improvementSuggestions: text("improvement_suggestions"),
  betterPhrasingExamples: text("better_phrasing_examples"),
  strengths: text("strengths"),
  weaknesses: text("weaknesses"),
  idealAnswer: text("ideal_answer"),
  fillerWords: text("filler_words").array(),
  timeTakenSeconds: integer("time_taken_seconds"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnswerSchema = createInsertSchema(answersTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAnswer = z.infer<typeof insertAnswerSchema>;
export type Answer = typeof answersTable.$inferSelect;
