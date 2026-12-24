import { type ChangeEvent, useRef, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCw,
  Smartphone,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  OcrExtractionFields,
  OcrExtractionResult,
} from '../../../shared/types';

interface OutageOcrPageProps {
  relayUrl: string;
  apkUrl: string;
  queue: OcrExtractionResult[];
  onAddToQueue: (result: OcrExtractionResult) => void;
  onRemoveFromQueue: (sheetId: string) => void;
  onPushToRegistration: (fields: OcrExtractionFields, sheetId: string) => void;
}

const makeSessionId = () =>
  `FD-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

export default function OutageOcrPage({
  relayUrl,
  apkUrl,
  queue,
  onAddToQueue,
  onRemoveFromQueue,
  onPushToRegistration,
}: OutageOcrPageProps) {
  const [tab, setTab] = useState<'download' | 'review'>('download');
  const [sessionId, setSessionId] = useState<string>(makeSessionId);
  const [secondsLeft, setSecondsLeft] = useState(300);

  const seenSheetIdsRef = useRef<Set<string>>(new Set());
  const [syncStatus, setSyncStatus] = useState<string>('Connecting to relay...');

  const [uploading, setUploading] = useState(false);
  const [ocrError, setOcrError] = useState('');
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);

  const activeItem = queue[0] ?? null;
  const [editableFields, setEditableFields] = useState<OcrExtractionFields | null>(null);

  useEffect(() => {
    setEditableFields(activeItem ? structuredClone(activeItem.fields) : null);
    setRotation(0);
    setZoom(1);
  }, [activeItem?.sheetId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionId]);

  const regeneratePairing = () => {
    setSessionId(makeSessionId());
    setSecondsLeft(300);
  };
useEffect(() => {
  let active = true;
  const normalizedSession = sessionId.trim().toUpperCase();

  const fetchNewSheets = async () => {
    try {
      const res = await fetch(
        `${relayUrl}/api/ocr/queue?sessionId=${encodeURIComponent(normalizedSession)}&meta=1`,
        { cache: 'no-store' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        items?: Array<{
          sheetId: string;
          source: 'mobile_qr_sync' | 'pc_upload';
        }>;
      };

      const newMobileMeta = (data.items ?? []).filter(
        (item) =>
          item.source === 'mobile_qr_sync' &&
          !seenSheetIdsRef.current.has(item.sheetId)
      );

      for (const meta of newMobileMeta) {
        seenSheetIdsRef.current.add(meta.sheetId);
        const fullRes = await fetch(
          `${relayUrl}/api/ocr/sheet/${encodeURIComponent(meta.sheetId)}`,
          { cache: 'no-store' }
        );
        if (!fullRes.ok) {
          seenSheetIdsRef.current.delete(meta.sheetId);
          continue;
        }
        const sheet = (await fullRes.json()) as {
          sheetId: string;
          source: 'mobile_qr_sync' | 'pc_upload';
          recordType: 'standard' | 'good_samaritan';
          capturedAt: string;
          fields: OcrExtractionFields;
          rawNotes?: string;
          imageDataUrl?: string;
        };
        if (!active) return;
        onAddToQueue({
          sheetId: sheet.sheetId,
          imageDataUrl: sheet.imageDataUrl ?? '',
          source: sheet.source,
          recordType: sheet.recordType,
          capturedAt: sheet.capturedAt,
          fields: sheet.fields,
          rawNotes: sheet.rawNotes,
        });
        setTab('review');
      }

      if (active) {
        setSyncStatus(`Listening on ${normalizedSession} (OK)`);
      }
    } catch (err) {
      if (active) {
        const msg = err instanceof Error ? err.message : 'unreachable';
        setSyncStatus(`Relay check failed (${msg})`);
      }
    }
  };

  void fetchNewSheets();
  const pollId = window.setInterval(() => void fetchNewSheets(), 3000);

  const es = new EventSource(
    `${relayUrl}/api/ocr/stream?sessionId=${encodeURIComponent(normalizedSession)}`
  );
  es.addEventListener('ocr_sheet_ready', () => {
    void fetchNewSheets();
  });

  return () => {
    active = false;
    window.clearInterval(pollId);
    es.close();
  };
}, [relayUrl, sessionId, onAddToQueue]);

  const pairingPayload = JSON.stringify({
    sessionId,
    relayUrl,
  });

  // Real Gemini API extraction call via api-relay (no fake simulation fallback).
  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setOcrError('');
    setUploading(true);
    try {
      const previewUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read selected image file.'));
        reader.readAsDataURL(file);
      });

      const body = new FormData();
      body.append('sheet', file);
      body.append('sessionId', sessionId);

      const response = await fetch(`${relayUrl}/api/ocr/extract`, {
        method: 'POST',
        body,
      });

      if (!response.ok) {
        const msg = await response.text();
        throw new Error(msg || `Relay returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        fields: OcrExtractionFields;
        rawNotes?: string;
        recordType?: 'standard' | 'good_samaritan';
      };

      onAddToQueue({
        sheetId: `OCR-${Date.now().toString().slice(-6)}`,
        imageDataUrl: previewUrl,
        source: 'pc_upload',
        recordType: data.recordType ?? 'standard',
        capturedAt: new Date().toISOString(),
        fields: data.fields,
        rawNotes: data.rawNotes,
      });
      setTab('review');
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Network error';
      setOcrError(
        `Real Gemini OCR relay at ${relayUrl}/api/ocr/extract is unavailable (${detail}). Start api-relay/ with your GEMINI_API_KEY configured in Step 2 to process handwritten sheets.`
      );
      setTab('review');
    } finally {
      setUploading(false);
    }
  };

  const updateField = (key: keyof OcrExtractionFields, value: string) => {
    setEditableFields((prev) =>
      prev ? { ...prev, [key]: { value, confidence: 'high' } } : prev
    );
  };

  const FIELD_LABELS: Array<{ key: keyof OcrExtractionFields; label: string }> = [
    { key: 'firstName', label: 'First Name' },
    { key: 'middleName', label: 'Middle Name' },
    { key: 'lastName', label: 'Last Name' },
    { key: 'sex', label: 'Sex' },
    { key: 'age', label: 'Age' },
    { key: 'bloodType', label: 'Blood Type' },
    { key: 'telephone', label: 'Telephone' },
    { key: 'email', label: 'Email / Gmail' },
    { key: 'ghanaCardNumber', label: 'Ghana Card Number' },
    { key: 'nhisNumber', label: 'NHIS Number' },
    { key: 'sponsoringOrganization', label: 'Sponsoring Org.' },
    { key: 'nokFirstName', label: 'NoK First Name' },
    { key: 'nokMiddleName', label: 'NoK Middle Name' },
    { key: 'nokLastName', label: 'NoK Last Name' },
    { key: 'nokTelephone', label: 'NoK Telephone' },
    { key: 'nokEmail', label: 'NoK Email / Gmail' },
  ];

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-charcoal-900">
            Outage Recovery &amp; Blackout Mobile OCR Bridge
          </h2>
          <p className="text-sm text-charcoal-500">
            Download the stateless React Native scanner and review handwritten sheets extracted via Gemini API.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('download')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold border ${
              tab === 'download'
                ? 'bg-clinical-blue text-hospital-white border-clinical-blue'
                : 'bg-hospital-white text-charcoal-700 border-charcoal-300'
            }`}
          >
            A. Download &amp; Pair App
          </button>
          <button
            type="button"
            onClick={() => setTab('review')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold border ${
              tab === 'review'
                ? 'bg-clinical-blue text-hospital-white border-clinical-blue'
                : 'bg-hospital-white text-charcoal-700 border-charcoal-300'
            }`}
          >
            B. OCR Review Queue ({queue.length})
          </button>
        </div>
      </div>

      {tab === 'download' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Download APK */}
          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-6 space-y-4">
            <div className="flex items-center gap-2 text-clinical-blue font-bold text-sm">
              <Smartphone className="h-4 w-4" />
              1. Download Blackout Scanner App (Android .apk)
            </div>
            <p className="text-xs text-charcoal-500 leading-relaxed">
              Staff scan this QR code after a power outage to install the lightweight React Native companion. It only photographs handwritten sheets and pushes them to the relay — no patient database is stored on the phone.
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="p-3 bg-hospital-white border border-charcoal-300 rounded">
                <QRCodeSVG value={apkUrl} size={136} fgColor="#1f2933" bgColor="#ffffff" />
              </div>
              <div className="space-y-3 text-xs">
                <div className="font-mono break-all text-charcoal-700 bg-hospital-surface p-2 rounded border border-charcoal-200">
                  {apkUrl}
                </div>
                <a
                  href={apkUrl}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-charcoal-900 hover:bg-charcoal-800 text-hospital-white font-semibold"
                >
                  <Download className="h-4 w-4" />
                  Direct .apk Download Link
                </a>
                <p className="text-[11px] text-charcoal-500">
                  APK binary attaches once mobile-scanner/ is compiled in Step 4.
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Session Pairing */}
          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-clinical-blue">
                2. Pair Scanner to This Desk Session
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-clinical-tint text-clinical-blue font-semibold">
                {sessionId}
              </span>
            </div>
            <p className="text-xs text-charcoal-500 leading-relaxed">
              Once open on a staff phone, scan this expiring pairing code so captured paper sheets stream directly into this PC&apos;s OCR Review Queue.
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="p-4 bg-hospital-white border border-charcoal-300 rounded">
                <QRCodeSVG
                  value={pairingPayload}
                  size={150}
                  level="M"
                  fgColor="#0a42fc"
                  bgColor="#ffffff"
                />
              </div>
              <div className="space-y-3 text-xs">
                <div className="font-semibold text-charcoal-900 tabular-nums">
                  {secondsLeft > 0 ? `Expires in ${mins}:${secs}` : 'Pairing QR expired'}
                </div>
                <div className="text-charcoal-500">Relay: {relayUrl}</div>
                <div className="text-medical-green font-semibold">{syncStatus}</div>
                <button
                  type="button"
                  onClick={regeneratePairing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-clinical-blue text-clinical-blue font-semibold hover:bg-clinical-tint"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate Pairing QR
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="space-y-4">
          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-charcoal-700">
              <span className="font-bold text-charcoal-900">Direct PC Sheet Upload:</span>{' '}
              Upload a photo of a synthetic handwritten outage sheet to call the real Gemini OCR relay.
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-md bg-clinical-blue hover:bg-clinical-blue-hover text-hospital-white text-xs font-semibold shrink-0">
              <Upload className="h-4 w-4" />
              {uploading ? 'Extracting via Gemini...' : 'Upload Handwritten Sheet'}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>

          {ocrError && (
            <div className="p-3.5 rounded-md border border-charcoal-900 bg-charcoal-900/5 text-xs text-charcoal-900 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{ocrError}</span>
            </div>
          )}

          {!activeItem || !editableFields ? (
            <div className="bg-hospital-white border border-charcoal-300 rounded-md p-10 text-center space-y-2">
              <div className="text-sm font-semibold text-charcoal-900">
                No scanned sheets in review queue
              </div>
              <p className="text-xs text-charcoal-500">
                Upload a handwritten form image above (with api-relay/ running) or send a capture from the paired mobile scanner.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Left: Sheet Preview */}
              <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal-900">
                    Sheet {activeItem.sheetId} ({activeItem.source})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      className="p-1.5 rounded border border-charcoal-300 text-charcoal-700"
                      title="Rotate"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
                      className="p-1.5 rounded border border-charcoal-300 text-charcoal-700"
                      title="Zoom out"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2, z + 0.2))}
                      className="p-1.5 rounded border border-charcoal-300 text-charcoal-700"
                      title="Zoom in"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="overflow-auto max-h-[520px] bg-hospital-surface border border-charcoal-200 rounded p-4 flex items-center justify-center">
                  <img
                    src={activeItem.imageDataUrl}
                    alt="Scanned handwritten registration sheet"
                    style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }}
                    className="max-w-full transition-transform"
                  />
                </div>
              </div>

              {/* Right: Human-Verified Editable Fields */}
              <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-charcoal-200 pb-2">
                  <h3 className="text-sm font-bold text-charcoal-900">
                    Mandatory Staff Review (Extracted Fields)
                  </h3>
                  <span className="text-[11px] text-charcoal-500">
                    Verify flagged entries before saving
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                  {FIELD_LABELS.map(({ key, label }) => {
                    const field = editableFields[key];
                    const needsCheck = field.confidence === 'check';
                    return (
                      <label key={key} className="block text-xs">
                        <span className="flex items-center justify-between font-semibold text-charcoal-700">
                          <span>{label}</span>
                          {needsCheck ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border border-charcoal-900 text-charcoal-900 font-bold">
                              CHECK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-medical-green font-semibold">
                              <CheckCircle2 className="h-3 w-3" /> OK
                            </span>
                          )}
                        </span>
                        <input
                          value={field.value}
                          onChange={(e) => updateField(key, e.target.value)}
                          className={`mt-1 w-full h-9 px-2.5 text-sm rounded-md border ${
                            needsCheck
                              ? 'border-charcoal-900 bg-clinical-tint/40'
                              : 'border-charcoal-300 bg-hospital-white'
                          }`}
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-2 border-t border-charcoal-200">
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(activeItem.sheetId)}
                    className="px-4 py-2 text-xs font-semibold rounded-md border border-charcoal-300 text-charcoal-700 hover:bg-hospital-surface"
                  >
                    Reject Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPushToRegistration(editableFields, activeItem.sheetId)
                    }
                    className="flex-1 py-2 px-4 text-xs font-bold rounded-md bg-medical-green text-hospital-white hover:opacity-95"
                  >
                    Push Verified Fields to Registration Form
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}