import fs from 'node:fs';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import type { ClinicalAlertPayload } from '../../shared/types';
import { config, isGeminiConfigured } from './config.js';
import {
  FollowUpSnapshotSchema,
  SummarizeInputSchema,
  generateSmartSummary,
  runFollowUpAgent,
} from './services/aiAgentService.js';
import { RelayConfigError } from './services/geminiClient.js';
import { extractSheetWithGemini } from './services/ocrService.js';
import {
  acknowledgeAlert,
  addAlert,
  completeFollowUpTask,
  enqueueOcrSheet,
  getAuditLogs,
  getOcrQueue,
  getOcrSheetById,
  listAlerts,
  listFollowUpTasks,
  logAudit,
  replaceOpenFollowUpTasks,
  subscribeAlerts,
  subscribeOcrSession,
} from './store/memoryStore.js';

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow curl / mobile requests with no Origin header, plus configured local UIs.
      if (!origin || config.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not permitted by relay CORS policy.`));
    },
  })
);
app.use(express.json({ limit: '15mb' }));

// Keep uploaded handwritten sheet images strictly in memory (never written to disk).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, WebP, HEIC) are supported for OCR.'));
    }
  },
});

const AlertSchema = z.object({
  alertId: z.string().min(1),
  priority: z.enum(['NORMAL', 'URGENT']),
  recordId: z.string().min(1),
  recordType: z.enum(['standard', 'good_samaritan']),
  displayName: z.string().min(1),
  identifiersMasked: z.string(),
  summary: z.string().min(1),
  dispatchedAt: z.string().min(1),
});

// 1. Health check (consumed by web-frontdesk status badge)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: 'in-memory-no-db',
    geminiConfigured: isGeminiConfigured(),
    model: config.geminiModel,
    activeAlerts: listAlerts().filter((a) => !a.acknowledged).length,
    openFollowUps: listFollowUpTasks().filter((t) => t.status === 'open').length,
    timestamp: new Date().toISOString(),
  });
});

// 2. Real Gemini OCR extraction (called by PC upload and Step 4 mobile scanner)
app.post('/api/ocr/extract', upload.single('sheet'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Attach an image file under form field "sheet".' });
      return;
    }

    const sessionId = String(req.body?.sessionId ?? 'DEFAULT').trim() || 'DEFAULT';
    const source =
      req.body?.source === 'mobile_qr_sync' ? 'mobile_qr_sync' : 'pc_upload';

    const extracted = await extractSheetWithGemini(
      req.file.buffer,
      req.file.mimetype
    );

    const sheetId = `OCR-${Date.now().toString().slice(-6)}`;
    const imageDataUrl =
      source === 'mobile_qr_sync'
        ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
        : undefined;

    enqueueOcrSheet({
      sheetId,
      sessionId,
      recordType: extracted.recordType,
      fields: extracted.fields,
      rawNotes: extracted.rawNotes,
      source,
      imageDataUrl,
      capturedAt: new Date().toISOString(),
    });

    logAudit(
      'OCR_EXTRACTED',
      sheetId,
      `Extracted ${extracted.recordType} sheet for session ${sessionId} (${source}).`
    );

    res.json({
      sheetId,
      sessionId,
      recordType: extracted.recordType,
      rawNotes: extracted.rawNotes,
      fields: extracted.fields,
    });
  } catch (err) {
    next(err);
  }
});

const OcrJsonSchema = z.object({
  sessionId: z.string().optional(),
  source: z.enum(['mobile_qr_sync', 'pc_upload']).optional(),
  docHint: z.enum(['standard_sheet', 'good_samaritan_sheet']).optional(),
  imageBase64: z.string().min(50),
  mimeType: z
    .string()
    .regex(/^image\//)
    .default('image/jpeg'),
});

app.post('/api/ocr/extract-json', async (req, res, next) => {
  try {
    const parsed = OcrJsonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid base64 OCR payload.',
        details: parsed.error.issues,
      });
      return;
    }

    const sessionId = (parsed.data.sessionId ?? 'DEFAULT').trim() || 'DEFAULT';
    const source = parsed.data.source ?? 'mobile_qr_sync';
    const mimeType = parsed.data.mimeType;
    const rawBase64 = parsed.data.imageBase64.replace(
      /^data:image\/[^;]+;base64,/,
      ''
    );
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be non-empty and under 10 MB.' });
      return;
    }

    const extracted = await extractSheetWithGemini(buffer, mimeType);
    const sheetId = `OCR-${Date.now().toString().slice(-6)}`;
    const recordType =
      parsed.data.docHint === 'good_samaritan_sheet'
        ? 'good_samaritan'
        : extracted.recordType;

    const imageDataUrl =
      source === 'mobile_qr_sync'
        ? `data:${mimeType};base64,${rawBase64}`
        : undefined;

    enqueueOcrSheet({
      sheetId,
      sessionId,
      recordType,
      fields: extracted.fields,
      rawNotes: extracted.rawNotes,
      source,
      imageDataUrl,
      capturedAt: new Date().toISOString(),
    });

    logAudit(
      'OCR_EXTRACTED',
      sheetId,
      `Extracted ${recordType} sheet for session ${sessionId} (${source}).`
    );

    res.json({
      sheetId,
      sessionId,
      recordType,
      rawNotes: extracted.rawNotes,
      fields: extracted.fields,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/ocr/queue', (req, res) => {
  const sessionId = String(req.query.sessionId ?? 'DEFAULT').trim().toUpperCase();
  const metaOnly = req.query.meta === '1';
  const items = getOcrQueue(sessionId);

  if (metaOnly) {
    res.json({
      sessionId,
      items: items.map((item) => ({
        sheetId: item.sheetId,
        sessionId: item.sessionId,
        recordType: item.recordType,
        source: item.source,
        capturedAt: item.capturedAt,
      })),
    });
    return;
  }

  res.json({ sessionId, items });
});

app.get('/api/ocr/sheet/:sheetId', (req, res) => {
  const sheet = getOcrSheetById(String(req.params.sheetId));
  if (!sheet) {
    res.status(404).json({ error: 'OCR sheet not found in session memory.' });
    return;
  }
  res.json(sheet);
});

app.get('/api/ocr/stream', (req, res) => {
  const sessionId = String(req.query.sessionId ?? 'DEFAULT').trim().toUpperCase();
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ sessionId })}\n\n`);

  const unsubscribe = subscribeOcrSession(sessionId, res);
  req.on('close', () => {
    unsubscribe();
    res.end();
  });
});

// 3. Smart AI Summary Generator (supports front desk + extensible surgical records)
app.post('/api/ai/summarize', async (req, res, next) => {
  try {
    const parsed = SummarizeInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid summary request', details: parsed.error.issues });
      return;
    }

    const summary = await generateSmartSummary(parsed.data);
    logAudit(
      'AI_SUMMARY_GENERATED',
      parsed.data.recordId,
      `Generated ${summary.suggestedPriority} summary for ${parsed.data.recordType}.`
    );
    res.json({ recordId: parsed.data.recordId, ...summary });
  } catch (err) {
    next(err);
  }
});

// 4. Automated Follow-Up Agent (Good Samaritan reconciliation, missing IDs, surgical checks)
app.post('/api/ai/follow-ups', async (req, res, next) => {
  try {
    const parsed = FollowUpSnapshotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid follow-up snapshot', details: parsed.error.issues });
      return;
    }

    const result = await runFollowUpAgent(parsed.data);
    replaceOpenFollowUpTasks(result.tasks);
    logAudit(
      'FOLLOW_UP_AGENT_RUN',
      `BATCH-${parsed.data.records.length}`,
      `Agent created ${result.tasks.length} prioritized follow-up tasks.`
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.get('/api/follow-ups', (_req, res) => {
  res.json({ tasks: listFollowUpTasks() });
});

app.patch('/api/follow-ups/:taskId', (req, res) => {
  const updated = completeFollowUpTask(String(req.params.taskId));
  if (!updated) {
    res.status(404).json({ error: 'Follow-up task not found.' });
    return;
  }
  res.json(updated);
});

// 5. Outbound Clinical Alerts (consumed by web-frontdesk + Step 3 clinical receiver stub)
app.post('/api/alerts', async (req, res, next) => {
  try {
    const parsed = AlertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid alert payload', details: parsed.error.issues });
      return;
    }

    const stored = addAlert(parsed.data as ClinicalAlertPayload);

    // Optional forward to an external webhook if configured
    let webhookForwarded = false;
    if (config.clinicalWebhookUrl) {
      try {
        const fw = await fetch(config.clinicalWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stored),
        });
        webhookForwarded = fw.ok;
      } catch {
        webhookForwarded = false;
      }
    }

    res.status(201).json({ ok: true, alert: stored, webhookForwarded });
  } catch (err) {
    next(err);
  }
});

app.get('/api/alerts', (_req, res) => {
  res.json({ alerts: listAlerts() });
});

app.get('/api/alerts/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`event: snapshot\ndata: ${JSON.stringify(listAlerts())}\n\n`);

  const unsubscribe = subscribeAlerts(res);
  req.on('close', () => {
    unsubscribe();
    res.end();
  });
});

app.post('/api/alerts/:alertId/acknowledge', (req, res) => {
  const updated = acknowledgeAlert(String(req.params.alertId));
  if (!updated) {
    res.status(404).json({ error: 'Alert not found.' });
    return;
  }
  res.json({ ok: true, alert: updated });
});

// 6. Anonymized session audit trail
app.get('/api/audit', (_req, res) => {
  res.json({ events: getAuditLogs() });
});

// 7. Downloadable Blackout Scanner APK host (binary added in Step 4)
app.get('/downloads/st-martins-scanner.apk', (_req, res) => {
  if (!fs.existsSync(config.apkFilePath)) {
    res.status(404).json({
      error: 'Blackout scanner APK is not built yet. Complete Step 4 (mobile-scanner/) and place the compiled .apk at api-relay/downloads/st-martins-scanner.apk.',
    });
    return;
  }
  res.download(config.apkFilePath, 'st-martins-scanner.apk');
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found on St. Martin API relay.' });
});

// Central error handler (avoids leaking secrets or stack traces to clients)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof RelayConfigError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.message });
    return;
  }
  const message =
    err instanceof Error ? err.message : 'Unexpected error processing relay request.';
  res.status(500).json({ error: message });
});

app.listen(config.port, config.host, () => {
  console.log(
    `[api-relay] Listening on http://${config.host}:${config.port} (in-memory, no DB)`
  );
  console.log(
    `[api-relay] Gemini configured: ${isGeminiConfigured()} | Model: ${config.geminiModel}`
  );
});