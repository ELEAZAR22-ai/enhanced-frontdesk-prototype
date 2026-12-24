export type ScannerStep = 'pair' | 'capture' | 'status';

export type DocumentHint =
  | 'standard_sheet'
  | 'good_samaritan_sheet';

export interface PairingPayload {
  sessionId: string;
  relayUrl: string;
  expiresInSec?: number;
}

export interface OcrFieldResult {
  value: string;
  confidence: 'high' | 'check';
}

export interface RelayOcrResponse {
  sheetId: string;
  sessionId: string;
  recordType: 'standard' | 'good_samaritan';
  rawNotes?: string;
  fields: Record<string, OcrFieldResult>;
}