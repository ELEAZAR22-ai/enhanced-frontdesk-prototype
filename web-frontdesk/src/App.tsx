import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  ClinicalAlertPayload,
  GoodSamaritanRecord,
  NavTab,
  OcrExtractionFields,
  OcrExtractionResult,
  PatientRecord,
  PriceItem,
} from '../../shared/types';
import AppShell from './components/AppShell';
import DirectoryPage from './components/DirectoryPage';
import GoodSamaritanPage from './components/GoodSamaritanPage';
import OutageOcrPage from './components/OutageOcrPage';
import OverviewPage from './components/OverviewPage';
import PriceLookupPage from './components/PriceLookupPage';
import QrPassPage from './components/QrPassPage';
import RegistrationPage from './components/RegistrationPage';
import {
  INITIAL_GOOD_SAMARITAN,
  INITIAL_PATIENTS,
  INITIAL_PRICES,
} from './data/seedData';
import { formatFullName, maskIdentifier } from './utils/idHelpers';

const env = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env;
const API_RELAY_URL =
  env.VITE_API_RELAY_URL ?? 'http://127.0.0.1:4000';
const PAYMENT_FEED_URL =
  env.VITE_PAYMENT_FEED_URL ?? 'http://127.0.0.1:5174/prices.json';
const CLINICAL_ALERT_URL =
  env.VITE_CLINICAL_ALERT_URL ?? `${API_RELAY_URL}/api/alerts`;
const MOBILE_APK_URL =
  env.VITE_MOBILE_APK_URL ??
  `${API_RELAY_URL}/downloads/st-martins-scanner.apk`;

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [patients, setPatients] = useState<PatientRecord[]>(INITIAL_PATIENTS);
  const [emergencies, setEmergencies] =
    useState<GoodSamaritanRecord[]>(INITIAL_GOOD_SAMARITAN);
  const [prices, setPrices] = useState<PriceItem[]>(INITIAL_PRICES);
  const [lastPriceSync, setLastPriceSync] = useState<string>(new Date().toISOString());

  const [paymentFeedLive, setPaymentFeedLive] = useState(false);
  const [clinicalRelayLive, setClinicalRelayLive] = useState(false);

  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedDirectoryId, setSelectedDirectoryId] = useState<string | null>(null);
  const [selectedQrPatientId, setSelectedQrPatientId] = useState<string | null>(
    INITIAL_PATIENTS[0]?.id ?? null
  );

  const [ocrQueue, setOcrQueue] = useState<OcrExtractionResult[]>([]);
  const [ocrPrefill, setOcrPrefill] = useState<OcrExtractionFields | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Poll external Payment Department read-only feed when stub is running (Step 3).
  useEffect(() => {
    let active = true;
    const pollFeed = async () => {
      try {
        const res = await fetch(PAYMENT_FEED_URL, { cache: 'no-store' });
        if (!res.ok) throw new Error('Feed unreachable');
        const payload = (await res.json()) as PriceItem[];
        if (active && Array.isArray(payload) && payload.length > 0) {
          setPrices(payload);
          setPaymentFeedLive(true);
          setLastPriceSync(new Date().toISOString());
        }
      } catch {
        if (active) setPaymentFeedLive(false);
      }
    };
    void pollFeed();
    const interval = window.setInterval(() => void pollFeed(), 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  // Probe clinical relay health endpoint gently.
  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_RELAY_URL}/api/health`, { cache: 'no-store' });
        if (active) setClinicalRelayLive(res.ok);
      } catch {
        if (active) setClinicalRelayLive(false);
      }
    };
    void checkHealth();
    const interval = window.setInterval(() => void checkHealth(), 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const dispatchClinicalAlert = async (
    payload: ClinicalAlertPayload
  ): Promise<boolean> => {
    try {
      const res = await fetch(CLINICAL_ALERT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setClinicalRelayLive(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleSavePatient = async (patient: PatientRecord) => {
    const delivered = await dispatchClinicalAlert({
      alertId: `ALR-${Date.now()}`,
      priority: 'NORMAL',
      recordId: patient.id,
      recordType: 'standard',
      displayName: formatFullName(patient.firstName, patient.middleName, patient.lastName),
      identifiersMasked: maskIdentifier(patient.nhisNumber ?? patient.ghanaCardNumber),
      summary: patient.aiIntakeSummary,
      dispatchedAt: new Date().toISOString(),
    });

    const saved: PatientRecord = {
      ...patient,
      clinicalAlertStatus: delivered ? 'sent' : 'queued_stub_offline',
    };
    setPatients((prev) => [saved, ...prev]);
    setSelectedQrPatientId(saved.id);
    showToast(
      delivered
        ? `Registered ${saved.id} & sent alert to clinical link.`
        : `Registered ${saved.id} in session memory (clinical link offline; alert queued).`
    );
    if (saved.qrChannel === 'whatsapp' || saved.qrChannel === 'sms') {
      setActiveTab('qr_pass');
    } else {
      setActiveTab('overview');
    }
  };

  const handleSaveEmergency = async (record: GoodSamaritanRecord) => {
    const delivered = await dispatchClinicalAlert({
      alertId: `ALR-EMG-${Date.now()}`,
      priority: 'URGENT',
      recordId: record.id,
      recordType: 'good_samaritan',
      displayName: `Unidentified ${record.observedSex}`,
      identifiersMasked: `Helper: ${record.helperFirstName} ${record.helperLastName}`,
      summary: record.aiIntakeSummary,
      dispatchedAt: new Date().toISOString(),
    });

    const saved: GoodSamaritanRecord = {
      ...record,
      clinicalAlertStatus: delivered ? 'urgent_sent' : 'queued_stub_offline',
    };
    setEmergencies((prev) => [saved, ...prev]);
    showToast(
      delivered
        ? `Logged ${saved.id} & dispatched URGENT alert to clinical link.`
        : `Logged ${saved.id} in session memory (clinical link offline; URGENT alert queued).`
    );
  };

  const handleLinkEmergencyToPatient = (emergencyId: string, patientId: string) => {
    setEmergencies((prev) =>
      prev.map((e) =>
        e.id === emergencyId
          ? { ...e, status: 'linked', linkedPatientId: patientId }
          : e
      )
    );
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId ? { ...p, linkedEmergencyId: emergencyId } : p
      )
    );
    showToast(`Reconciled ${emergencyId} to Master Patient ID ${patientId}.`);
  };

  const openEmergencyCount = emergencies.filter((e) => e.status === 'open').length;

  const handleAddOcr = useCallback((item: OcrExtractionResult) => {
  setOcrQueue((prev) =>
    prev.some((existing) => existing.sheetId === item.sheetId)
      ? prev
      : [item, ...prev]
  );
}, []);

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onSubmitGlobalSearch={() => setActiveTab('directory')}
      paymentFeedLive={paymentFeedLive}
      clinicalRelayLive={clinicalRelayLive}
      openEmergencyCount={openEmergencyCount}
      ocrQueueCount={ocrQueue.length}
    >
      {toast && (
        <div className="no-print mb-4 p-3 rounded-md bg-medical-green-tint border border-medical-green/40 text-medical-green text-sm font-medium flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
        <OverviewPage
          patients={patients}
          emergencies={emergencies}
          ocrQueueCount={ocrQueue.length}
          lastPriceSync={lastPriceSync}
          paymentFeedLive={paymentFeedLive}
          clinicalRelayLive={clinicalRelayLive}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'register' && (
        <RegistrationPage
          existingPatients={patients}
          prefillFromOcr={ocrPrefill}
          onClearOcrPrefill={() => setOcrPrefill(null)}
          onSavePatient={handleSavePatient}
          onOpenExistingPatient={(id) => {
            setSelectedDirectoryId(id);
            setActiveTab('directory');
          }}
        />
      )}

      {activeTab === 'good_samaritan' && (
        <GoodSamaritanPage
          emergencies={emergencies}
          onSaveEmergency={handleSaveEmergency}
          onJumpToDirectoryLink={(id) => {
            setSelectedDirectoryId(id);
            setActiveTab('directory');
          }}
        />
      )}

      {activeTab === 'directory' && (
        <DirectoryPage
          patients={patients}
          emergencies={emergencies}
          searchQuery={globalSearch}
          onSearchQueryChange={setGlobalSearch}
          selectedId={selectedDirectoryId}
          onSelectId={setSelectedDirectoryId}
          onOpenQrPass={(id) => {
            setSelectedQrPatientId(id);
            setActiveTab('qr_pass');
          }}
          onLinkEmergencyToPatient={handleLinkEmergencyToPatient}
        />
      )}

      {activeTab === 'prices' && (
        <PriceLookupPage
          prices={prices}
          feedLive={paymentFeedLive}
          lastUpdated={lastPriceSync}
        />
      )}

      {activeTab === 'qr_pass' && (
        <QrPassPage
          patients={patients}
          selectedPatientId={selectedQrPatientId}
          onSelectPatientId={setSelectedQrPatientId}
        />
      )}

      {activeTab === 'outage_ocr' && (
        <OutageOcrPage
          relayUrl={API_RELAY_URL}
          apkUrl={MOBILE_APK_URL}
          queue={ocrQueue}
          onAddToQueue={handleAddOcr}
          onRemoveFromQueue={(sheetId) =>
            setOcrQueue((prev) => prev.filter((item) => item.sheetId !== sheetId))
          }
          onPushToRegistration={(fields, sheetId) => {
            setOcrPrefill(fields);
            setOcrQueue((prev) => prev.filter((item) => item.sheetId !== sheetId));
            setActiveTab('register');
            showToast(`Loaded verified fields from ${sheetId} into Registration.`);
          }}
        />
      )}
    </AppShell>
  );
}