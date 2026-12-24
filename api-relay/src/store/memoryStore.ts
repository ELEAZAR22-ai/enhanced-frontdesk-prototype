import type { Response } from 'express';
import type {
  ClinicalAlertPayload,
  OcrExtractionFields,
} from '../../../shared/types';

export interface StoredAlert extends ClinicalAlertPayload {
  acknowledged: boolean;
  acknowledgedAt?: string;
}

export interface QueuedOcrSheet {
  sheetId: string;
  sessionId: string;
  recordType: 'standard' | 'good_samaritan';
  fields: OcrExtractionFields;
  rawNotes?: string;
  source: 'mobile_qr_sync' | 'pc_upload';
  imageDataUrl?: string;
  capturedAt: string;
}

export interface FollowUpTask {
  taskId: string;
  recordId: string;
  recordType: 'standard' | 'good_samaritan' | 'surgical_record';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'open' | 'completed';
  title: string;
  reason: string;
  recommendedAction: string;
  dueWindow: 'immediate' | 'today' | 'within_48h' | 'within_7d';
  createdAt: string;
  completedAt?: string;
}

export interface AuditEvent {
  eventId: string;
  action:
    | 'OCR_EXTRACTED'
    | 'AI_SUMMARY_GENERATED'
    | 'FOLLOW_UP_AGENT_RUN'
    | 'FOLLOW_UP_COMPLETED'
    | 'ALERT_DISPATCHED'
    | 'ALERT_ACKNOWLEDGED';
  referenceId: string;
  detail: string;
  timestamp: string;
}

const MAX_ITEMS = 200;

const alerts: StoredAlert[] = [];
const ocrQueues = new Map<string, QueuedOcrSheet[]>();
const followUpTasks: FollowUpTask[] = [];
const auditLogs: AuditEvent[] = [];

const alertSubscribers = new Set<Response>();
const ocrSubscribers = new Map<string, Set<Response>>();

function trimList<T>(list: T[]) {
  if (list.length > MAX_ITEMS) list.splice(MAX_ITEMS);
}

function sendSse(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function logAudit(
  action: AuditEvent['action'],
  referenceId: string,
  detail: string
) {
  auditLogs.unshift({
    eventId: `AUD-${Date.now().toString(36).toUpperCase()}`,
    action,
    referenceId,
    detail,
    timestamp: new Date().toISOString(),
  });
  trimList(auditLogs);
}

export function getAuditLogs(): AuditEvent[] {
  return auditLogs.slice(0, 100);
}

// --- Clinical Alerts ---
export function addAlert(payload: ClinicalAlertPayload): StoredAlert {
  const stored: StoredAlert = { ...payload, acknowledged: false };
  alerts.unshift(stored);
  trimList(alerts);
  logAudit(
    'ALERT_DISPATCHED',
    payload.recordId,
    `${payload.priority} ${payload.recordType} alert queued for external clinical link.`
  );
  for (const res of alertSubscribers) {
    sendSse(res, 'alert', stored);
  }
  return stored;
}

export function listAlerts(): StoredAlert[] {
  return alerts;
}

export function acknowledgeAlert(alertId: string): StoredAlert | null {
  const found = alerts.find((a) => a.alertId === alertId);
  if (!found) return null;
  found.acknowledged = true;
  found.acknowledgedAt = new Date().toISOString();
  logAudit('ALERT_ACKNOWLEDGED', found.recordId, `Alert ${alertId} acknowledged.`);
  for (const res of alertSubscribers) {
    sendSse(res, 'alert_updated', found);
  }
  return found;
}

export function subscribeAlerts(res: Response): () => void {
  alertSubscribers.add(res);
  return () => {
    alertSubscribers.delete(res);
  };
}

// --- Mobile-to-PC OCR Queue ---
export function enqueueOcrSheet(sheet: QueuedOcrSheet): void {
  const key = (sheet.sessionId || 'DEFAULT').trim().toUpperCase();
  const normalized: QueuedOcrSheet = { ...sheet, sessionId: key };
  const current = ocrQueues.get(key) ?? [];
  current.unshift(normalized);
  if (current.length > 30) current.splice(30);
  ocrQueues.set(key, current);

  console.log(
    `[api-relay] Queued ${normalized.sheetId} for session ${key} (${normalized.source})`
  );

  const listeners = ocrSubscribers.get(key);
  if (listeners) {
    // Emit lightweight metadata only (no huge base64 image inside SSE frame).
    const ping = {
      sheetId: normalized.sheetId,
      sessionId: key,
      source: normalized.source,
      recordType: normalized.recordType,
      capturedAt: normalized.capturedAt,
    };
    for (const res of listeners) {
      sendSse(res, 'ocr_sheet_ready', ping);
    }
  }
}
export function getOcrQueue(sessionId: string): QueuedOcrSheet[] {
  const key = (sessionId || 'DEFAULT').trim().toUpperCase();
  return ocrQueues.get(key) ?? [];
}

export function getOcrSheetById(sheetId: string): QueuedOcrSheet | null {
  for (const list of ocrQueues.values()) {
    const found = list.find((item) => item.sheetId === sheetId);
    if (found) return found;
  }
  return null;
}

export function subscribeOcrSession(sessionId: string, res: Response): () => void {
  const key = (sessionId || 'DEFAULT').trim().toUpperCase();
  const set = ocrSubscribers.get(key) ?? new Set<Response>();
  set.add(res);
  ocrSubscribers.set(key, set);
  return () => {
    set.delete(res);
    if (set.size === 0) ocrSubscribers.delete(key);
  };
}

// --- Follow-Up Agent Tasks ---
export function replaceOpenFollowUpTasks(newTasks: FollowUpTask[]): FollowUpTask[] {
  const completed = followUpTasks.filter((t) => t.status === 'completed');
  followUpTasks.length = 0;
  followUpTasks.push(...newTasks, ...completed);
  trimList(followUpTasks);
  return followUpTasks;
}

export function listFollowUpTasks(): FollowUpTask[] {
  return followUpTasks;
}

export function completeFollowUpTask(taskId: string): FollowUpTask | null {
  const found = followUpTasks.find((t) => t.taskId === taskId);
  if (!found) return null;
  found.status = 'completed';
  found.completedAt = new Date().toISOString();
  logAudit('FOLLOW_UP_COMPLETED', found.recordId, `Task ${taskId} marked completed.`);
  return found;
}