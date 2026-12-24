import {
  ArrowRight,
  HeartHandshake,
  QrCode,
  ReceiptText,
  ScanText,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AnyHospitalRecord,
  GoodSamaritanRecord,
  NavTab,
  PatientRecord,
} from '../../../shared/types';
import { formatFullName, formatTime } from '../utils/idHelpers';

interface OverviewPageProps {
  patients: PatientRecord[];
  emergencies: GoodSamaritanRecord[];
  ocrQueueCount: number;
  lastPriceSync: string;
  paymentFeedLive: boolean;
  clinicalRelayLive: boolean;
  onNavigate: (tab: NavTab) => void;
}

export default function OverviewPage({
  patients,
  emergencies,
  ocrQueueCount,
  lastPriceSync,
  paymentFeedLive,
  clinicalRelayLive,
  onNavigate,
}: OverviewPageProps) {
  const openEmergencies = emergencies.filter((e) => e.status === 'open').length;
  const totalAlerts = patients.length + emergencies.length;
  const recent: AnyHospitalRecord[] = [...patients, ...emergencies]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-charcoal-900">Front Desk Overview</h2>
          <p className="text-sm text-charcoal-500">
            Session activity snapshot for patient intake, emergency logging, and external links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-clinical-blue hover:bg-clinical-blue-hover text-hospital-white text-sm font-medium"
          >
            <UserPlus className="h-4 w-4" />
            New Patient
          </button>
          <button
            type="button"
            onClick={() => onNavigate('good_samaritan')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-charcoal-900 hover:bg-charcoal-800 text-hospital-white text-sm font-medium"
          >
            <HeartHandshake className="h-4 w-4" />
            Good Samaritan
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Registered (Trial)
          </p>
          <p className="mt-2 text-2xl font-bold text-charcoal-900 tabular-nums">
            {patients.length}
          </p>
        </div>
        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Good Sam. Pending ID
          </p>
          <p className="mt-2 text-2xl font-bold text-clinical-blue tabular-nums">
            {openEmergencies}
          </p>
        </div>
        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Clinical Alerts Logged
          </p>
          <p className="mt-2 text-2xl font-bold text-medical-green tabular-nums">
            {totalAlerts}
          </p>
        </div>
        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            OCR Sheets Pending
          </p>
          <p className="mt-2 text-2xl font-bold text-charcoal-900 tabular-nums">
            {ocrQueueCount}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('prices')}
          className="bg-hospital-white border border-charcoal-300 hover:border-clinical-blue rounded-md p-4 text-left flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-clinical-tint text-clinical-blue">
              <ReceiptText className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-charcoal-900">Lookup Prices (RO)</div>
              <div className="text-xs text-charcoal-500">Labs, scans, &amp; 10 medicines</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-charcoal-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('qr_pass')}
          className="bg-hospital-white border border-charcoal-300 hover:border-clinical-blue rounded-md p-4 text-left flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-clinical-tint text-clinical-blue">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-charcoal-900">Generate QR Pass</div>
              <div className="text-xs text-charcoal-500">WhatsApp, SMS, or card fallback</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-charcoal-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('outage_ocr')}
          className="bg-hospital-white border border-charcoal-300 hover:border-clinical-blue rounded-md p-4 text-left flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-clinical-tint text-clinical-blue">
              <ScanText className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-charcoal-900">Blackout App &amp; OCR</div>
              <div className="text-xs text-charcoal-500">Download APK &amp; review scans</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-charcoal-500" />
        </button>
      </div>

      {/* Recent Table + Integration Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-hospital-white border border-charcoal-300 rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-charcoal-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-charcoal-900">
              Recent Registrations &amp; Clinical Alert Status
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('directory')}
              className="text-xs font-semibold text-clinical-blue hover:underline"
            >
              View Directory
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-hospital-surface text-charcoal-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-2.5 text-left">ID</th>
                  <th className="px-4 py-2.5 text-left">Name / Case</th>
                  <th className="px-4 py-2.5 text-left">Type</th>
                  <th className="px-4 py-2.5 text-left">Time</th>
                  <th className="px-4 py-2.5 text-left">Clinical Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200">
                {recent.map((item) => {
                  const isGs = item.recordType === 'good_samaritan';
                  const label = isGs
                    ? `Unidentified ${item.observedSex}${item.estimatedAgeRange ? ` (${item.estimatedAgeRange})` : ''}`
                    : formatFullName(item.firstName, item.middleName, item.lastName);

                  return (
                    <tr key={item.id} className="hover:bg-hospital-surface/60">
                      <td className="px-4 py-2.5 font-mono text-xs text-charcoal-900 tabular-nums">
                        {item.id}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-charcoal-900">{label}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded border ${
                            isGs
                              ? 'bg-charcoal-900 text-hospital-white border-charcoal-900'
                              : 'bg-clinical-tint text-clinical-blue border-clinical-blue/25'
                          }`}
                        >
                          {isGs ? 'Good Sam.' : 'Standard'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-charcoal-500 tabular-nums">
                        {formatTime(item.createdAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded border ${
                            item.clinicalAlertStatus.includes('sent')
                              ? 'bg-medical-green-tint text-medical-green border-medical-green/30'
                              : 'bg-hospital-surface text-charcoal-700 border-charcoal-300'
                          }`}
                        >
                          {item.clinicalAlertStatus === 'urgent_sent'
                            ? 'URGENT Sent'
                            : item.clinicalAlertStatus === 'sent'
                              ? 'Sent'
                              : 'Queued (Stub Off)'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-4">
          <h3 className="text-sm font-bold text-charcoal-900">External Links &amp; Bridge</h3>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded border border-charcoal-200 bg-hospital-surface flex items-start gap-2.5">
              {paymentFeedLive ? (
                <Wifi className="h-4 w-4 text-medical-green shrink-0 mt-0.5" />
              ) : (
                <WifiOff className="h-4 w-4 text-charcoal-500 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold text-charcoal-900">
                  Payment Department Feed (Read-Only)
                </div>
                <div className="text-charcoal-500">
                  {paymentFeedLive
                    ? `Connected &middot; Last sync ${formatTime(lastPriceSync)}`
                    : 'Stub offline — displaying illustrative ~GH₵ sample prices.'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded border border-charcoal-200 bg-hospital-surface flex items-start gap-2.5">
              {clinicalRelayLive ? (
                <Wifi className="h-4 w-4 text-medical-green shrink-0 mt-0.5" />
              ) : (
                <WifiOff className="h-4 w-4 text-charcoal-500 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold text-charcoal-900">
                  Clinical Alert Link (Outbound)
                </div>
                <div className="text-charcoal-500">
                  {clinicalRelayLive
                    ? 'Active — dispatching alerts to Doctors/Nurses link.'
                    : 'Relay offline — alerts remain queued in session memory.'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded border border-clinical-blue/25 bg-clinical-tint text-charcoal-700">
              <div className="font-semibold text-clinical-blue">
                Gemini OCR Relay (Step 2)
              </div>
              <p className="mt-1 leading-relaxed">
                Uses your Gemini API key via the local Node.js relay so keys stay out of browser code and the mobile scanner holds zero local database.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}