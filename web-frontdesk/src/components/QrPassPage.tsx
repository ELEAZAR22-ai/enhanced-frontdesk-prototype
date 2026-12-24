import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Copy, Printer, Send } from 'lucide-react';
import type { PatientRecord } from '../../../shared/types';
import { formatFullName, maskIdentifier } from '../utils/idHelpers';

interface QrPassPageProps {
  patients: PatientRecord[];
  selectedPatientId: string | null;
  onSelectPatientId: (id: string) => void;
}

export default function QrPassPage({
  patients,
  selectedPatientId,
  onSelectPatientId,
}: QrPassPageProps) {
  const [dispatchNotice, setDispatchNotice] = useState('');

  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  if (!patient) {
    return (
      <div className="bg-hospital-white border border-charcoal-300 rounded-md p-6 text-sm text-charcoal-500">
        No registered patients yet. Register a patient first to generate a cardless QR pass.
      </div>
    );
  }

  const fullName = formatFullName(patient.firstName, patient.middleName, patient.lastName);
  const qrPayload = JSON.stringify({
    facility: 'SMMH-ODORKOR',
    mpiId: patient.id,
    v: 1,
  });

  const handleDispatchPreview = (channel: 'WhatsApp' | 'SMS') => {
    setDispatchNotice(
      `Trial preview prepared for ${channel} to ${maskIdentifier(patient.telephone)}. Live gateway dispatch attaches in backend integration.`
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`https://smmh-odorkor.local/pass/${patient.id}`);
      setDispatchNotice('Patient pass reference link copied to clipboard.');
    } catch {
      setDispatchNotice(`Reference link: https://smmh-odorkor.local/pass/${patient.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-charcoal-900">Cardless QR Patient Pass</h2>
          <p className="text-sm text-charcoal-500">
            Optional digital QR pass with partial ID masking (Act 843 safe) and physical card fallback.
          </p>
        </div>
        <select
          value={patient.id}
          onChange={(e) => {
            onSelectPatientId(e.target.value);
            setDispatchNotice('');
          }}
          className="h-9 px-3 text-sm bg-hospital-white border border-charcoal-300 rounded-md text-charcoal-900"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id} — {formatFullName(p.firstName, p.middleName, p.lastName)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Printable Card */}
        <div className="print-only-card bg-hospital-white border-2 border-charcoal-900 rounded-lg p-6 max-w-md w-full space-y-4">
          <div className="border-b border-charcoal-200 pb-3">
            <div className="text-xs font-bold tracking-wider text-clinical-blue uppercase">
              St. Martin&apos;s Memorial Hospital
            </div>
            <div className="text-xs text-charcoal-500">Odorkor, Greater Accra &middot; Patient Pass</div>
          </div>

          <div className="flex items-center gap-5">
            <div className="p-2.5 bg-hospital-white border border-charcoal-300 rounded">
              <QRCodeSVG
                value={qrPayload}
                size={124}
                fgColor="#1f2933"
                bgColor="#ffffff"
                level="M"
              />
            </div>
            <div className="space-y-1.5 text-sm min-w-0">
              <div className="font-bold text-charcoal-900 text-base truncate">{fullName}</div>
              <div className="font-mono text-xs text-clinical-blue font-semibold tabular-nums">
                ID: {patient.id}
              </div>
              <div className="text-xs text-charcoal-700">
                {patient.sex} &middot; {patient.age} {patient.ageUnit} &middot; Blood: {patient.bloodType}
              </div>
              <div className="text-xs text-charcoal-500 tabular-nums">
                NHIS: {maskIdentifier(patient.nhisNumber)}
              </div>
              <div className="text-xs text-charcoal-500 tabular-nums">
                Ghana Card: {maskIdentifier(patient.ghanaCardNumber)}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-charcoal-500 border-t border-charcoal-200 pt-2.5">
            Present this pass at the clinical station. Receiving staff verify two identifiers before opening the record.
          </p>
        </div>

        {/* Delivery Options */}
        <div className="no-print bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
          <h3 className="text-sm font-bold text-charcoal-900">Optional Delivery &amp; Fallback</h3>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => handleDispatchPreview('WhatsApp')}
              className="w-full py-2.5 px-4 rounded-md bg-medical-green hover:opacity-95 text-hospital-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Send className="h-4 w-4" />
              Send via WhatsApp (Preview)
            </button>

            <button
              type="button"
              onClick={() => handleDispatchPreview('SMS')}
              className="w-full py-2.5 px-4 rounded-md bg-clinical-blue hover:bg-clinical-blue-hover text-hospital-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Send className="h-4 w-4" />
              Send via SMS (Preview)
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full py-2 px-4 rounded-md border border-charcoal-300 bg-hospital-white text-charcoal-700 hover:bg-hospital-surface text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Copy className="h-4 w-4" />
              Copy Patient Pass Link
            </button>
          </div>

          <div className="pt-3 border-t border-charcoal-200 space-y-2">
            <div className="text-xs font-semibold text-charcoal-900">
              Fallback (No Smartphone / Children / Elderly)
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 px-4 rounded-md bg-charcoal-900 hover:bg-charcoal-800 text-hospital-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Printer className="h-4 w-4" />
              Print Physical Card Slip
            </button>
          </div>

          {dispatchNotice && (
            <div className="p-3 rounded bg-medical-green-tint border border-medical-green/30 text-xs text-medical-green flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{dispatchNotice}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}