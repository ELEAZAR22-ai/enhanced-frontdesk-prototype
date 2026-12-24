import { useMemo, useState } from 'react';
import { Lock, Plus, Printer, Search, Trash2 } from 'lucide-react';
import type { PriceCategory, PriceItem } from '../../../shared/types';
import { formatTime } from '../utils/idHelpers';

interface PriceLookupPageProps {
  prices: PriceItem[];
  feedLive: boolean;
  lastUpdated: string;
}

const CATEGORIES: Array<'All' | PriceCategory> = [
  'All',
  'Lab Test',
  'Scanning / Imaging',
  'Medicine',
];

export default function PriceLookupPage({
  prices,
  feedLive,
  lastUpdated,
}: PriceLookupPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PriceCategory>('All');
  const [nhisOnly, setNhisOnly] = useState(false);
  const [slipItems, setSlipItems] = useState<Array<{ item: PriceItem; qty: number }>>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prices.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (nhisOnly && item.nhisStatus === 'Not Covered') return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [prices, search, category, nhisOnly]);

  const addToSlip = (item: PriceItem) => {
    setSlipItems((prev) => {
      const idx = prev.findIndex((p) => p.item.id === item.id);
      if (idx >= 0) {
        return prev.map((p, i) => (i === idx ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const removeFromSlip = (id: string) => {
    setSlipItems((prev) => prev.filter((p) => p.item.id !== id));
  };

  const totalGhs = slipItems.reduce((sum, entry) => sum + entry.item.priceGhs * entry.qty, 0);

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-charcoal-900">
            Service, Scan &amp; Medicine Price Lookup
          </h2>
          <p className="text-sm text-charcoal-500">
            Read-only reference linked to the external Payment Department feed.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-charcoal-300 bg-hospital-white text-xs font-semibold text-charcoal-700">
          <Lock className="h-3.5 w-3.5 text-clinical-blue" />
          Read-Only &middot; Last sync {formatTime(lastUpdated)} ({feedLive ? 'Live' : 'Sample'})
        </span>
      </div>

      <div className="no-print p-3 rounded-md border border-clinical-blue/25 bg-clinical-tint text-xs text-charcoal-700">
        Prices below are approximate (<span className="font-semibold">~GH&#8373;</span>) sample trial figures and illustrative NHIS flags until connected to the live Payment Department feed. Edit, add, and delete actions are disabled at the front desk.
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="no-print xl:col-span-2 bg-hospital-white border border-charcoal-300 rounded-md overflow-hidden">
          <div className="p-4 border-b border-charcoal-200 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-charcoal-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search lab test, scan, or medicine..."
                  className="w-full h-9 pl-9 pr-3 text-sm border border-charcoal-300 rounded-md focus:outline-none focus:ring-2 focus:ring-clinical-blue/30"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal-700 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={nhisOnly}
                  onChange={(e) => setNhisOnly(e.target.checked)}
                  className="accent-medical-green"
                />
                NHIS Covered / Partial Only
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded text-xs font-semibold border ${
                    category === cat
                      ? 'bg-clinical-blue text-hospital-white border-clinical-blue'
                      : 'bg-hospital-white text-charcoal-700 border-charcoal-300 hover:bg-hospital-surface'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-hospital-surface text-charcoal-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">Item &amp; Unit</th>
                  <th className="px-4 py-2.5 text-left">Category</th>
                  <th className="px-4 py-2.5 text-left">NHIS (Sample)</th>
                  <th className="px-4 py-2.5 text-right">~Price (GH&#8373;)</th>
                  <th className="px-4 py-2.5 text-right">Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-hospital-surface/60">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-charcoal-900">{item.name}</div>
                      <div className="text-xs text-charcoal-500">{item.unit}</div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-charcoal-700">{item.category}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded border ${
                          item.nhisStatus === 'Covered'
                            ? 'bg-medical-green-tint text-medical-green border-medical-green/30'
                            : item.nhisStatus === 'Partial'
                              ? 'bg-clinical-tint text-clinical-blue border-clinical-blue/30'
                              : 'bg-hospital-surface text-charcoal-500 border-charcoal-300'
                        }`}
                      >
                        {item.nhisStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-charcoal-900">
                      ~{item.priceGhs.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => addToSlip(item)}
                        className="inline-flex items-center justify-center h-7 w-7 rounded border border-clinical-blue text-clinical-blue hover:bg-clinical-tint"
                        title="Add to Estimate Slip"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-charcoal-500">
                      No matching services or medicines found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Printable Estimate Slip */}
        <div className="print-only-card bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
          <div className="border-b border-charcoal-200 pb-3">
            <h3 className="text-sm font-bold text-charcoal-900">
              Patient Price Estimate Slip
            </h3>
            <p className="text-xs text-charcoal-500">
              St. Martin&apos;s Memorial Hospital, Odorkor
            </p>
          </div>

          {slipItems.length === 0 ? (
            <p className="text-xs text-charcoal-500 py-4">
              Click <strong>+</strong> beside any lab test, scan, or medicine to build a quick walk-in estimate.
            </p>
          ) : (
            <div className="space-y-2.5">
              {slipItems.map(({ item, qty }) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 text-xs border-b border-charcoal-200 pb-2"
                >
                  <div>
                    <div className="font-semibold text-charcoal-900">
                      {item.name} &times;{qty}
                    </div>
                    <div className="text-charcoal-500">~GH&#8373; {item.priceGhs.toFixed(2)} each</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-charcoal-900">
                      ~{(item.priceGhs * qty).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromSlip(item.id)}
                      className="no-print text-charcoal-500 hover:text-charcoal-900"
                      title="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 text-sm font-bold text-charcoal-900">
                <span>Estimated Total</span>
                <span className="tabular-nums">~GH&#8373; {totalGhs.toFixed(2)}</span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-charcoal-500 leading-relaxed">
            Illustrative estimate only. Final billing is confirmed at the Payment Department.
          </p>

          <div className="no-print flex gap-2">
            <button
              type="button"
              disabled={slipItems.length === 0}
              onClick={() => setSlipItems([])}
              className="flex-1 py-2 text-xs font-medium rounded border border-charcoal-300 text-charcoal-700 hover:bg-hospital-surface disabled:opacity-50"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={slipItems.length === 0}
              onClick={() => window.print()}
              className="flex-1 py-2 text-xs font-bold rounded bg-clinical-blue text-hospital-white hover:bg-clinical-blue-hover inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Slip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}