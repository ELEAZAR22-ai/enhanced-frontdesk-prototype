import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const relayRoot = path.resolve(__dirname, '..');

const defaultOrigins = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
  'http://127.0.0.1:5175',
  'http://localhost:5175',
];

const parsedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const rawKey = (process.env.GEMINI_API_KEY ?? '').trim();

export const config = {
  host: process.env.HOST?.trim() || '127.0.0.1',
  port: Number(process.env.PORT ?? 4000),
  geminiApiKey: rawKey,
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  geminiFallbackModels: (
  process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.1-flash-lite,gemini-4-hydrogen'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean),
  allowedOrigins: parsedOrigins.length > 0 ? parsedOrigins : defaultOrigins,
  clinicalWebhookUrl: (process.env.CLINICAL_WEBHOOK_URL ?? '').trim(),
  apkFilePath: path.resolve(
    relayRoot,
    process.env.APK_FILE_PATH?.trim() || './downloads/st-martins-scanner.apk'
  ),
};

export function isGeminiConfigured(): boolean {
  return (
    config.geminiApiKey.length > 10 &&
    config.geminiApiKey !== 'your_gemini_api_key_here'
  );
}