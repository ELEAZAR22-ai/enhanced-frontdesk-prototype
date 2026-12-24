import { GoogleGenAI } from '@google/genai';
import { config, isGeminiConfigured } from '../config.js';

export class RelayConfigError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'RelayConfigError';
  }
}

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new RelayConfigError(
      'GEMINI_API_KEY is not configured in api-relay/.env. Copy .env.example to .env, add your Gemini API key, and restart api-relay.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return cachedClient;
}

export function parseGeminiJson<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('Gemini returned an empty response.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

type GenerateContentArgs = Parameters<
  GoogleGenAI['models']['generateContent']
>[0];

function isTransientError(err: unknown): boolean {
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  const text = err instanceof Error ? err.message : String(err);
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(text)
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function generateContentWithFallback(
  params: Omit<GenerateContentArgs, 'model'>
) {
  const ai = getGeminiClient();
  const models = Array.from(
    new Set([config.geminiModel, ...config.geminiFallbackModels])
  );

  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[api-relay] Trying OCR/AI model: ${model} (attempt ${attempt})`);
        return await ai.models.generateContent({ ...params, model });
      } catch (err) {
        lastError = err;
        if (!isTransientError(err)) {
          // Non-transient error (e.g., bad API key or invalid request) — stop immediately.
          throw err;
        }
        if (attempt === 1) {
          await sleep(1000 + Math.floor(Math.random() * 500));
        }
      }
    }
    console.warn(`[api-relay] Model ${model} busy; falling back to next model...`);
  }

  throw new Error(
    `All configured Gemini models (${models.join(', ')}) are temporarily busy. Wait a few seconds and tap Send again. Last detail: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}