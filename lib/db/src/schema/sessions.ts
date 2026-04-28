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

export const sessionsTable = pgTable("sessions", {
  id: serial("id").primaryKey(),
  jobRole: text("job_role").notNull(),
  difficulty: text("difficulty").notNull().default("intermediate"),
  sessionType: text("session_type").notNull().default("practice"),
  status: text("status").notNull().default("active"),
  totalScore: real("total_score"),
  totalQuestions: integer("total_questions").notNull().default(5),
  answeredQuestions: integer("answered_questions").notNull().default(0),
  durationSeconds: integer("duration_seconds"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
