import { pgTable, text, serial, timestamp, integer, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const analysesTable = pgTable("analyses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  patientName: text("patient_name").notNull(),
  patientAge: integer("patient_age").notNull(),
  patientGender: text("patient_gender").notNull(),
  previousReportDetails: text("previous_report_details"),
  imageFileName: text("image_file_name").notNull(),
  imageData: text("image_data").notNull(),
  classification: text("classification").notNull(),
  confidenceScore: real("confidence_score").notNull(),
  riskLevel: text("risk_level").notNull(),
  hemoglobinEstimate: real("hemoglobin_estimate"),
  gradcamData: text("gradcam_data"),
  branchScores: jsonb("branch_scores").notNull(),
  recommendations: jsonb("recommendations").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnalysisSchema = createInsertSchema(analysesTable).omit({ id: true, createdAt: true });
export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analysesTable.$inferSelect;
