import { Type, type Schema } from '@google/genai';
import { z } from 'zod';
import { config } from '../config.js';
import type { FollowUpTask } from '../store/memoryStore.js';
import { getGeminiClient, parseGeminiJson } from './geminiClient.js';

export const SummarizeInputSchema = z.object({
  recordId: z.string().min(1),
  recordType: z.enum(['standard', 'good_samaritan', 'surgical_record']),
  sex: z.string().default('Unknown'),
  ageLabel: z.string().default('Unknown'),
  bloodType: z.string().optional(),
  hasGhanaCard: z.boolean().default(false),
  hasNhis: z.boolean().default(false),
  hasSponsor: z.boolean().default(false),
  hasNextOfKin: z.boolean().default(false),
  arrivalOrClinicalNote: z.string().max(600).optional(),
  // Optional fields for future surgical record management extension
  procedureLabel: z.string().max(200).optional(),
  surgicalStage: z.enum(['pre_op', 'intra_op', 'post_op', 'discharged']).optional(),
  daysSinceEvent: z.number().min(0).max(365).optional(),
});

export type SummarizeInput = z.infer<typeof SummarizeInputSchema>;

export interface SummaryOutput {
  headline: string;
  handoffSummary: string;
  missingDataFlags: string[];
  suggestedPriority: 'NORMAL' | 'HIGH' | 'URGENT';
  recommendedNextStep: string;
}

const summaryResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    handoffSummary: { type: Type.STRING },
    missingDataFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedPriority: { type: Type.STRING, enum: ['NORMAL', 'HIGH', 'URGENT'] },
    recommendedNextStep: { type: Type.STRING },
  },
  required: [
    'headline',
    'handoffSummary',
    'missingDataFlags',
    'suggestedPriority',
    'recommendedNextStep',
  ],
};

export async function generateSmartSummary(
  input: SummarizeInput
): Promise<SummaryOutput> {
  const ai = getGeminiClient();

  const prompt = [
    'Generate a concise, structured hospital handoff summary from this de-identified record metadata.',
    'Do NOT diagnose conditions or invent clinical facts.',
    'Keep handoffSummary to 1-2 crisp sentences suitable for a nursing/surgical alert banner.',
    'Highlight missing identifiers (such as NHIS, Ghana Card, Next of Kin, or blood type) inside missingDataFlags.',
    'If recordType is "good_samaritan", suggest priority "URGENT".',
    'If recordType is "surgical_record", highlight the surgical stage (pre_op/post_op/discharged) and next monitoring or follow-up checkpoint.',
    `Record metadata: ${JSON.stringify(input)}`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: config.geminiModel,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a careful hospital workflow AI assistant producing brief, accurate, non-diagnostic intake and surgical-handoff summaries for staff review.',
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: summaryResponseSchema,
    },
  });

  return parseGeminiJson<SummaryOutput>(response.text);
}

export const FollowUpSnapshotSchema = z.object({
  records: z
    .array(
      z.object({
        recordId: z.string().min(1),
        recordType: z.enum(['standard', 'good_samaritan', 'surgical_record']),
        status: z.string().default('open'),
        ageHours: z.number().min(0).default(0),
        missingFields: z.array(z.string()).default([]),
        contextNote: z.string().max(400).optional(),
      })
    )
    .max(50),
});

export type FollowUpSnapshot = z.infer<typeof FollowUpSnapshotSchema>;

const followUpResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    overviewNote: { type: Type.STRING },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          recordId: { type: Type.STRING },
          recordType: {
            type: Type.STRING,
            enum: ['standard', 'good_samaritan', 'surgical_record'],
          },
          priority: { type: Type.STRING, enum: ['HIGH', 'MEDIUM', 'LOW'] },
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          recommendedAction: { type: Type.STRING },
          dueWindow: {
            type: Type.STRING,
            enum: ['immediate', 'today', 'within_48h', 'within_7d'],
          },
        },
        required: [
          'recordId',
          'recordType',
          'priority',
          'title',
          'reason',
          'recommendedAction',
          'dueWindow',
        ],
      },
    },
  },
  required: ['overviewNote', 'tasks'],
};

export interface FollowUpAgentResult {
  overviewNote: string;
  tasks: FollowUpTask[];
}

export async function runFollowUpAgent(
  snapshot: FollowUpSnapshot
): Promise<FollowUpAgentResult> {
  if (snapshot.records.length === 0) {
    return {
      overviewNote: 'No pending records were supplied for follow-up review.',
      tasks: [],
    };
  }

  const ai = getGeminiClient();

  const prompt = [
    'Act as a hospital operations follow-up agent reviewing de-identified pending records.',
    'Prioritize unresolved Good Samaritan / unidentified emergency cases as HIGH with dueWindow "immediate" or "today".',
    'Prioritize surgical_record items needing pre-op verification or post-op recovery checks appropriately by ageHours and contextNote.',
    'For standard records with missing IDs, NHIS, blood type, or Next of Kin, assign MEDIUM or LOW priority with clear, polite staff follow-up actions.',
    'Avoid clinical diagnoses or inventing unstated medical details.',
    `Pending records snapshot: ${JSON.stringify(snapshot.records)}`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: config.geminiModel,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a smart hospital follow-up scheduling agent. Output concise, actionable staff follow-up tasks ranked by operational urgency for human review.',
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: followUpResponseSchema,
    },
  });

  const parsed = parseGeminiJson<{
    overviewNote: string;
    tasks: Array<Omit<FollowUpTask, 'taskId' | 'status' | 'createdAt'>>;
  }>(response.text);

  const now = new Date().toISOString();
  const tasks: FollowUpTask[] = parsed.tasks.map((task, idx) => ({
    ...task,
    taskId: `FUP-${Date.now().toString(36).toUpperCase()}-${idx + 1}`,
    status: 'open',
    createdAt: now,
  }));

  return { overviewNote: parsed.overviewNote, tasks };
}