import type { ReactNode } from 'react';
import {
  Activity,
  FolderSearch,
  HeartHandshake,
  LayoutDashboard,
  QrCode,
  ReceiptText,
  ScanText,
  Search,
  UserPlus,
} from 'lucide-react';
import type { NavTab } from '../../../shared/types';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  onSubmitGlobalSearch: () => void;
  paymentFeedLive: boolean;
  clinicalRelayLive: boolean;
  openEmergencyCount: number;
  ocrQueueCount: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'register', label: 'New Patient', icon: UserPlus },
  { id: 'good_samaritan', label: 'Good Samaritan', icon: HeartHandshake },
  { id: 'directory', label: 'Patient Directory', icon: FolderSearch },
  { id: 'prices', label: 'Price Lookup (RO)', icon: ReceiptText },
  { id: 'qr_pass', label: 'QR Patient Pass', icon: QrCode },
  { id: 'outage_ocr', label: 'Outage OCR & App', icon: ScanText },
];

export default function AppShell({
  activeTab,
  onSelectTab,
  globalSearch,
  onGlobalSearchChange,
  onSubmitGlobalSearch,
  paymentFeedLive,
  clinicalRelayLive,
  openEmergencyCount,
  ocrQueueCount,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-hospital-surface">
      {/* Persistent Top Header */}
      <header className="no-print sticky top-0 z-30 h-16 bg-hospital-white border-b border-charcoal-300 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-md bg-clinical-blue text-hospital-white flex items-center justify-center shrink-0">
            <Activity className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-wide text-charcoal-900 truncate">
              ST. MARTIN&apos;S MEMORIAL HOSPITAL, ODORKOR
            </h1>
            <p className="text-xs text-charcoal-500">
              Front Desk Registration System &middot; Authorized Front Desk Only
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitGlobalSearch();
          }}
          className="hidden md:flex items-center flex-1 max-w-sm relative"
        >
          <Search className="h-4 w-4 text-charcoal-500 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            placeholder="Search Name, Phone, Ghana Card, NHIS..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-hospital-surface border border-charcoal-300 rounded-md text-charcoal-900 placeholder:text-charcoal-500 focus:outline-none focus:ring-2 focus:ring-clinical-blue/30 focus:border-clinical-blue"
          />
        </form>

        <div className="flex items-center gap-2 shrink-0 text-xs font-medium">
          <span
            className={`px-2.5 py-1 rounded border flex items-center gap-1.5 ${
              paymentFeedLive
                ? 'bg-medical-green-tint border-medical-green/40 text-medical-green'
                : 'bg-hospital-surface border-charcoal-300 text-charcoal-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                paymentFeedLive ? 'bg-medical-green' : 'bg-charcoal-500'
              }`}
            />
            Pay: {paymentFeedLive ? 'Live' : 'Sample'}
          </span>

          <span
            className={`hidden sm:flex px-2.5 py-1 rounded border items-center gap-1.5 ${
              clinicalRelayLive
                ? 'bg-medical-green-tint border-medical-green/40 text-medical-green'
                : 'bg-hospital-surface border-charcoal-300 text-charcoal-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                clinicalRelayLive ? 'bg-medical-green' : 'bg-charcoal-500'
              }`}
            />
            Clin: {clinicalRelayLive ? 'Live' : 'Standby'}
          </span>

          <span className="px-2.5 py-1 rounded bg-clinical-tint border border-clinical-blue/30 text-clinical-blue font-semibold">
            TRIAL &middot; NO DB
          </span>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Deep Charcoal Sidebar */}
        <aside className="no-print w-60 bg-charcoal-900 text-hospital-white flex flex-col justify-between shrink-0">
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badge =
                item.id === 'good_samaritan' && openEmergencyCount > 0
                  ? openEmergencyCount
                  : item.id === 'outage_ocr' && ocrQueueCount > 0
                    ? ocrQueueCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-clinical-blue text-hospital-white'
                      : 'text-charcoal-200 hover:bg-charcoal-800 hover:text-hospital-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {badge !== null && (
                    <span className="tabular-nums text-[11px] px-1.5 py-0.5 rounded bg-hospital-white/15 text-hospital-white font-semibold">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-charcoal-800 text-xs text-charcoal-300 space-y-1.5">
            <div className="font-semibold text-hospital-white">System Runtime</div>
            <div>Mode: In-Memory UI Trial</div>
            <div>OCR Engine: Gemini API Relay</div>
            <div>Compliance: Act 843 Safe Demo</div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 lg:p-6 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}