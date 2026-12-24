import { useMemo, useState } from 'react';
import { Link2, QrCode, Search, X } from 'lucide-react';
import type {
  AnyHospitalRecord,
  GoodSamaritanRecord,
  PatientRecord,
} from '../../../shared/types';
import { formatFullName, formatTime, maskIdentifier } from '../utils/idHelpers';

interface DirectoryPageProps {
  patients: PatientRecord[];
  emergencies: GoodSamaritanRecord[];
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onOpenQrPass: (patientId: string) => void;
  onLinkEmergencyToPatient: (emergencyId: string, patientId: string) => void;
}

type FilterMode = 'all' | 'standard' | 'gs_open' | 'gs_linked';

export default function DirectoryPage({
  patients,
  emergencies,
  searchQuery,
  onSearchQueryChange,
  selectedId,
  onSelectId,
  onOpenQrPass,
  onLinkEmergencyToPatient,
}: DirectoryPageProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [linkTargetPatientId, setLinkTargetPatientId] = useState<string>(
    patients[0]?.id ?? ''
  );

  const combined = useMemo<AnyHospitalRecord[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: AnyHospitalRecord[] = [...patients, ...emergencies];

    return list
      .filter((rec) => {
        if (filter === 'standard' && rec.recordType !== 'standard') return false;
        if (
          filter === 'gs_open' &&
          (rec.recordType !== 'good_samaritan' || rec.status !== 'open')
        ) {
          return false;
        }
        if (
          filter === 'gs_linked' &&
          (rec.recordType !== 'good_samaritan' || rec.status !== 'linked')
        ) {
          return false;
        }
        if (!q) return true;

        const haystack =
          rec.recordType === 'standard'
            ? [
                rec.id,
                rec.firstName,
                rec.middleName ?? '',
                rec.lastName,
                rec.telephone,
                rec.ghanaCardNumber ?? '',
                rec.nhisNumber ?? '',
              ]
                .join(' ')
                .toLowerCase()
            : [
                rec.id,
                rec.helperFirstName,
                rec.helperLastName,
                rec.helperTelephone,
                rec.arrivalNote ?? '',
              ]
                .join(' ')
                .toLowerCase();

        return haystack.includes(q);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [patients, emergencies, filter, searchQuery]);

  const selectedRecord =
    [...patients, ...emergencies].find((r) => r.id === selectedId) ?? null;

  const openGsCount = emergencies.filter((e) => e.status === 'open').length;
  const linkedGsCount = emergencies.filter((e) => e.status === 'linked').length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-charcoal-900">
          Patient Directory &amp; Emergency Reconciliation
        </h2>
        <p className="text-sm text-charcoal-500">
          Search by name, phone, Ghana Card, NHIS, or link open Good Samaritan records to a Master Patient ID.
        </p>
      </div>

      <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-3">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-charcoal-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search Name, Phone, ID, Ghana Card, NHIS..."
            className="w-full h-9 pl-9 pr-3 text-sm border border-charcoal-300 rounded-md focus:outline-none focus:ring-2 focus:ring-clinical-blue/30"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: 'all', label: `All (${patients.length + emergencies.length})` },
              { id: 'standard', label: `Standard (${patients.length})` },
              { id: 'gs_open', label: `Good Sam. Open (${openGsCount})` },
              { id: 'gs_linked', label: `Linked (${linkedGsCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1 rounded border font-semibold ${
                filter === f.id
                  ? 'bg-clinical-blue text-hospital-white border-clinical-blue'
                  : 'bg-hospital-white text-charcoal-700 border-charcoal-300 hover:bg-hospital-surface'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 bg-hospital-white border border-charcoal-300 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-hospital-surface text-charcoal-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">ID</th>
                  <th className="px-4 py-2.5 text-left">Name / Case</th>
                  <th className="px-4 py-2.5 text-left">Type</th>
                  <th className="px-4 py-2.5 text-left">Contact</th>
                  <th className="px-4 py-2.5 text-left">Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200">
                {combined.map((rec) => {
                  const isGs = rec.recordType === 'good_samaritan';
                  const isSelected = rec.id === selectedId;
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onSelectId(rec.id)}
                      className={`cursor-pointer ${
                        isSelected ? 'bg-clinical-tint' : 'hover:bg-hospital-surface/60'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-charcoal-900 tabular-nums">
                        {rec.id}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-charcoal-900">
                        {isGs
                          ? `Unidentified ${rec.observedSex}`
                          : formatFullName(rec.firstName, rec.middleName, rec.lastName)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`text-xs px-2 py-0.5 rounded border font-medium ${
                            isGs
                              ? rec.status === 'linked'
                                ? 'bg-medical-green-tint text-medical-green border-medical-green/30'
                                : 'bg-charcoal-900 text-hospital-white border-charcoal-900'
                              : 'bg-clinical-tint text-clinical-blue border-clinical-blue/30'
                          }`}
                        >
                          {isGs ? (rec.status === 'linked' ? 'GS Linked' : 'GS Open') : 'Standard'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-charcoal-700">
                        {isGs ? rec.helperTelephone : rec.telephone}
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-charcoal-500">
                        {formatTime(rec.createdAt)}
                      </td>
                    </tr>
                  );
                })}
                {combined.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-charcoal-500">
                      No matching records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Drawer */}
        <div className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-charcoal-200 pb-2">
            <h3 className="text-sm font-bold text-charcoal-900">Record Details</h3>
            {selectedRecord && (
              <button
                type="button"
                onClick={() => onSelectId(null)}
                className="text-charcoal-500 hover:text-charcoal-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {!selectedRecord ? (
            <p className="text-xs text-charcoal-500 py-4">
              Select any row to inspect details, issue a QR pass, or link an emergency record.
            </p>
          ) : selectedRecord.recordType === 'standard' ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono text-clinical-blue font-bold">{selectedRecord.id}</div>
                <div className="text-base font-bold text-charcoal-900 mt-0.5">
                  {formatFullName(
                    selectedRecord.firstName,
                    selectedRecord.middleName,
                    selectedRecord.lastName
                  )}
                </div>
                <div className="text-charcoal-500">
                  {selectedRecord.sex} &middot; {selectedRecord.age} {selectedRecord.ageUnit} &middot; Blood:{' '}
                  {selectedRecord.bloodType}
                </div>
              </div>
              <div className="p-2.5 rounded bg-hospital-surface border border-charcoal-200 space-y-1">
                <div>Phone: <span className="tabular-nums font-medium">{selectedRecord.telephone}</span></div>
                {selectedRecord.email && <div>Email: {selectedRecord.email}</div>}
                <div>Ghana Card: {maskIdentifier(selectedRecord.ghanaCardNumber)}</div>
                <div>NHIS: {maskIdentifier(selectedRecord.nhisNumber)}</div>
                {selectedRecord.sponsoringOrganization && (
                  <div>Sponsor: {selectedRecord.sponsoringOrganization}</div>
                )}
              </div>
              <div className="p-2.5 rounded bg-hospital-surface border border-charcoal-200 space-y-1">
                <div className="font-bold text-charcoal-900">Next of Kin</div>
                <div>
                  {formatFullName(
                    selectedRecord.nextOfKin.firstName,
                    selectedRecord.nextOfKin.middleName,
                    selectedRecord.nextOfKin.lastName
                  )}
                </div>
                <div className="tabular-nums">{selectedRecord.nextOfKin.telephone}</div>
                {selectedRecord.nextOfKin.email && <div>{selectedRecord.nextOfKin.email}</div>}
              </div>
              {selectedRecord.linkedEmergencyId && (
                <div className="p-2 rounded bg-medical-green-tint border border-medical-green/30 text-medical-green font-medium">
                  Reconciled from emergency case {selectedRecord.linkedEmergencyId}
                </div>
              )}
              <button
                type="button"
                onClick={() => onOpenQrPass(selectedRecord.id)}
                className="w-full py-2 px-3 rounded bg-clinical-blue hover:bg-clinical-blue-hover text-hospital-white font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <QrCode className="h-4 w-4" />
                Open Cardless QR Pass
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono text-charcoal-900 font-bold">{selectedRecord.id}</div>
                <div className="text-base font-bold text-charcoal-900 mt-0.5">
                  Unidentified {selectedRecord.observedSex}
                  {selectedRecord.estimatedAgeRange ? ` (${selectedRecord.estimatedAgeRange})` : ''}
                </div>
                {selectedRecord.arrivalNote && (
                  <p className="text-charcoal-500 mt-1">{selectedRecord.arrivalNote}</p>
                )}
              </div>
              <div className="p-2.5 rounded bg-hospital-surface border border-charcoal-200 space-y-1">
                <div className="font-bold text-charcoal-900">Good Samaritan</div>
                <div>
                  {formatFullName(
                    selectedRecord.helperFirstName,
                    selectedRecord.helperMiddleName,
                    selectedRecord.helperLastName
                  )}{' '}
                  ({selectedRecord.helperSex}, {selectedRecord.helperAge} yrs)
                </div>
                <div className="tabular-nums">Phone: {selectedRecord.helperTelephone}</div>
                <div>
                  ID: {selectedRecord.helperIdType}{' '}
                  {selectedRecord.helperIdNumber
                    ? `(${maskIdentifier(selectedRecord.helperIdNumber)})`
                    : ''}
                </div>
              </div>
              <div className="p-2.5 rounded bg-hospital-surface border border-charcoal-200 space-y-1">
                <div className="font-bold text-charcoal-900">Helper Next of Kin</div>
                <div>
                  {formatFullName(
                    selectedRecord.helperNextOfKin.firstName,
                    selectedRecord.helperNextOfKin.middleName,
                    selectedRecord.helperNextOfKin.lastName
                  )}
                </div>
                <div className="tabular-nums">{selectedRecord.helperNextOfKin.telephone}</div>
                {selectedRecord.additionalEmergencyContact && (
                  <div>Other: {selectedRecord.additionalEmergencyContact}</div>
                )}
              </div>

              {selectedRecord.status === 'open' ? (
                <div className="p-3 rounded border border-clinical-blue/35 bg-clinical-tint space-y-2">
                  <div className="font-bold text-clinical-blue">
                    Reconcile to Master Patient ID
                  </div>
                  <select
                    value={linkTargetPatientId}
                    onChange={(e) => setLinkTargetPatientId(e.target.value)}
                    className="w-full h-9 px-2 rounded border border-charcoal-300 bg-hospital-white text-charcoal-900"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} — {formatFullName(p.firstName, p.middleName, p.lastName)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!linkTargetPatientId}
                    onClick={() =>
                      onLinkEmergencyToPatient(selectedRecord.id, linkTargetPatientId)
                    }
                    className="w-full py-2 px-3 rounded bg-clinical-blue text-hospital-white font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Link Emergency Case to MPI
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded bg-medical-green-tint border border-medical-green/30 text-medical-green font-medium">
                  Linked to {selectedRecord.linkedPatientId}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}