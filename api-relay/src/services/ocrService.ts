import { Type, type Schema } from '@google/genai';
import { z } from 'zod';
import {
  generateContentWithFallback,
  parseGeminiJson,
} from './geminiClient.js';
import type { OcrExtractionFields } from '../../../shared/types';

const FIELD_KEYS: Array<keyof OcrExtractionFields> = [
  'firstName',
  'middleName',
  'lastName',
  'sex',
  'age',
  'bloodType',
  'telephone',
  'email',
  'ghanaCardNumber',
  'nhisNumber',
  'sponsoringOrganization',
  'nokFirstName',
  'nokMiddleName',
  'nokLastName',
  'nokTelephone',
  'nokEmail',
];

const ocrFieldSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    value: { type: Type.STRING },
    confidence: { type: Type.STRING, enum: ['high', 'check'] },
  },
  required: ['value', 'confidence'],
};

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    recordType: { type: Type.STRING, enum: ['standard', 'good_samaritan'] },
    rawNotes: { type: Type.STRING },
    fields: {
      type: Type.OBJECT,
      properties: Object.fromEntries(FIELD_KEYS.map((k) => [k, ocrFieldSchema])),
      required: FIELD_KEYS,
    },
  },
  required: ['recordType', 'rawNotes', 'fields'],
};

const zodField = z.object({
  value: z.string().default(''),
  confidence: z.enum(['high', 'check']).default('check'),
});

const zodResult = z.object({
  recordType: z.enum(['standard', 'good_samaritan']).default('standard'),
  rawNotes: z.string().default(''),
  fields: z.record(z.string(), zodField),
});

export interface OcrServiceOutput {
  recordType: 'standard' | 'good_samaritan';
  rawNotes: string;
  fields: OcrExtractionFields;
}

export async function extractSheetWithGemini(
  imageBuffer: Buffer,
  mimeType: string
): Promise<OcrServiceOutput> {
  const base64Image = imageBuffer.toString('base64');

  const prompt = [
    'Extract handwritten or printed patient registration fields from this hospital outage intake sheet.',
    'Do NOT invent or guess missing values — leave unreadable or blank fields as an empty string "" with confidence "check".',
    'Set confidence to "high" only when the handwriting or text is clearly legible.',
    'Set confidence to "check" for messy handwriting, crossed-out text, partial digits, ambiguous Ghana Card/NHIS numbers, or missing fields.',
    'Normalize sex to "Male", "Female", or "Other" when legible. Keep age numeric only (e.g., "29").',
    'Normalize bloodType to one of A+, A-, B+, B-, AB+, AB-, O+, O-, Unknown when written.',
    'If the sheet is clearly for an unconscious/unidentified patient brought in by a Good Samaritan, set recordType to "good_samaritan" and summarize helper details inside rawNotes.',
    'The photo may be rotated 90 degrees sideways; mentally orient it upright before reading.',
    'If the sheet is plain lined paper without printed labels, infer fields from context (patient full name, numeric age, patient phone, sex, then next-of-kin name and next-of-kin phone) and mark inferred entries with confidence "check" so staff confirm them.',
  ].join(' ');

 const response = await generateContentWithFallback({
  contents: [
    {
      role: 'user',
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType,
            data: base64Image,
          },
        },
      ],
    },
  ],
  config: {
    systemInstruction:
      'You are a careful hospital intake OCR assistant. Accuracy matters more than completeness; flag uncertainty with confidence="check" so human reception staff verify every doubtful entry.',
    responseMimeType: 'application/json',
    responseSchema,
  },
});
  const rawParsed = parseGeminiJson<unknown>(response.text);
  const checked = zodResult.parse(rawParsed);

  const normalized = {} as OcrExtractionFields;
  for (const key of FIELD_KEYS) {
    const item = checked.fields[key] ?? { value: '', confidence: 'check' as const };
    const value = item.value.trim();
    normalized[key] = {
      value,
      // Blank values or very short ID/phone entries are flagged for human inspection.
      confidence:
        !value ||
        ((key === 'telephone' || key === 'nokTelephone') && value.replace(/\D/g, '').length < 9)
          ? 'check'
          : item.confidence,
    };
  }

  return {
    recordType: checked.recordType,
    rawNotes: checked.rawNotes.trim(),
    fields: normalized,
  };
}