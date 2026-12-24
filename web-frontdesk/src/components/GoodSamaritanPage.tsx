import { type FormEvent, useState } from 'react';
import { AlertTriangle, Link2, Send } from 'lucide-react';
import type { GoodSamaritanRecord, Sex } from '../../../shared/types';
import {
  buildGoodSamaritanSummary,
  formatFullName,
  nextHospitalId,
} from '../utils/idHelpers';

interface GoodSamaritanPageProps {
  emergencies: GoodSamaritanRecord[];
  onSaveEmergency: (record: GoodSamaritanRecord) => Promise<void>;
  onJumpToDirectoryLink: (emergencyId: string) => void;
}

export default function GoodSamaritanPage({
  emergencies,
  onSaveEmergency,
  onJumpToDirectoryLink,
}: GoodSamaritanPageProps) {
  const nextTempId = nextHospitalId('EMG', emergencies.length + 1);

  const [observedSex, setObservedSex] = useState<Sex | 'Unknown'>('Unknown');
  const [estimatedAgeRange, setEstimatedAgeRange] = useState('');
  const [arrivalNote, setArrivalNote] = useState('');

  const [helperFirstName, setHelperFirstName] = useState('');
  const [helperMiddleName, setHelperMiddleName] = useState('');
  const [helperLastName, setHelperLastName] = useState('');
  const [helperTelephone, setHelperTelephone] = useState('');
  const [helperAge, setHelperAge] = useState('');
  const [helperSex, setHelperSex] = useState<Sex>('Male');
  const [helperIdType, setHelperIdType] = useState<'None' | 'Ghana Card' | 'NHIS'>('None');
  const [helperIdNumber, setHelperIdNumber] = useState('');

  const [nokFirstName, setNokFirstName] = useState('');
  const [nokMiddleName, setNokMiddleName] = useState('');
  const [nokLastName, setNokLastName] = useState('');
  const [nokTelephone, setNokTelephone] = useState('');
  const [additionalEmergencyContact, setAdditionalEmergencyContact] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openCases = emergencies.filter((e) => e.status === 'open');

  const previewSummary = buildGoodSamaritanSummary({
    observedSex,
    estimatedAgeRange,
    arrivalNote,
    helperName: helperFirstName.trim()
      ? formatFullName(helperFirstName, helperMiddleName, helperLastName)
      : 'Good Samaritan',
    helperTelephone: helperTelephone.trim() || 'pending phone',
  });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedAge = Number(helperAge);
    if (!helperFirstName.trim() || !helperLastName.trim() || !helperTelephone.trim()) {
      setErrorMsg('Please enter the Good Samaritan first name, last name, and telephone.');
      return;
    }
    if (!helperAge.trim() || Number.isNaN(parsedAge) || parsedAge < 10 || parsedAge > 120) {
      setErrorMsg('Please enter a valid age for the Good Samaritan.');
      return;
    }
    if (!nokFirstName.trim() || !nokLastName.trim() || !nokTelephone.trim()) {
      setErrorMsg('Please complete the Good Samaritan next of kin name and telephone.');
      return;
    }

    setSubmitting(true);
    try {
      const record: GoodSamaritanRecord = {
        id: nextTempId,
        recordType: 'good_samaritan',
        observedSex,
        estimatedAgeRange: estimatedAgeRange.trim() || undefined,
        arrivalNote: arrivalNote.trim() || undefined,
        helperFirstName: helperFirstName.trim(),
        helperMiddleName: helperMiddleName.trim() || undefined,
        helperLastName: helperLastName.trim(),
        helperTelephone: helperTelephone.trim(),
        helperAge: parsedAge,
        helperSex,
        helperIdType,
        helperIdNumber: helperIdType === 'None' ? undefined : helperIdNumber.trim() || undefined,
        helperNextOfKin: {
          firstName: nokFirstName.trim(),
          middleName: nokMiddleName.trim() || undefined,
          lastName: nokLastName.trim(),
          telephone: nokTelephone.trim(),
        },
        additionalEmergencyContact: additionalEmergencyContact.trim() || undefined,
        status: 'open',
        clinicalAlertStatus: 'pending',
        aiIntakeSummary: previewSummary,
        createdAt: new Date().toISOString(),
      };
      await onSaveEmergency(record);

      setObservedSex('Unknown');
      setEstimatedAgeRange('');
      setArrivalNote('');
      setHelperFirstName('');
      setHelperMiddleName('');
      setHelperLastName('');
      setHelperTelephone('');
      setHelperAge('');
      setHelperSex('Male');
      setHelperIdType('None');
      setHelperIdNumber('');
      setNokFirstName('');
      setNokMiddleName('');
      setNokLastName('');
      setNokTelephone('');
      setAdditionalEmergencyContact('');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1 w-full h-10 px-3 text-sm bg-hospital-white border border-charcoal-300 rounded-md text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-clinical-blue/30 focus:border-clinical-blue';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="bg-charcoal-900 text-hospital-white rounded-md p-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-clinical-tint" />
        <div>
          <h2 className="text-lg font-bold">Good Samaritan / Unconscious Patient Intake</h2>
          <p className="text-xs text-charcoal-200 mt-0.5">
            Use when an unconscious or unidentified patient arrives without records. Logs helper details under a temporary ID and dispatches an urgent alert to the external clinical link.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-md border border-charcoal-900 bg-charcoal-900/5 text-sm text-charcoal-900 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-5">
          {/* 1. Temporary Emergency Case Tag */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              1. Temporary Emergency Case Tag
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Auto-Generated Temp ID
                <input
                  readOnly
                  value={nextTempId}
                  className="mt-1 w-full h-10 px-3 text-sm font-mono bg-hospital-surface border border-charcoal-300 rounded-md text-charcoal-900"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Observed Sex
                <select
                  value={observedSex}
                  onChange={(e) => setObservedSex(e.target.value as Sex | 'Unknown')}
                  className={inputClass}
                >
                  <option value="Unknown">Unknown</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Estimated Age Range (Optional)
                <input
                  value={estimatedAgeRange}
                  onChange={(e) => setEstimatedAgeRange(e.target.value)}
                  className={inputClass}
                  placeholder="e.g., 30-40 yrs"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-charcoal-700">
              Arrival Note (Optional)
              <input
                value={arrivalNote}
                onChange={(e) => setArrivalNote(e.target.value)}
                className={inputClass}
                placeholder="e.g., Found unresponsive near Odorkor junction"
              />
            </label>
          </section>

          {/* 2. Good Samaritan Identity */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              2. Good Samaritan Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                First Name *
                <input
                  value={helperFirstName}
                  onChange={(e) => setHelperFirstName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Middle Name (Optional)
                <input
                  value={helperMiddleName}
                  onChange={(e) => setHelperMiddleName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Last Name *
                <input
                  value={helperLastName}
                  onChange={(e) => setHelperLastName(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Telephone Number *
                <input
                  value={helperTelephone}
                  onChange={(e) => setHelperTelephone(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="0240000000"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Age *
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={helperAge}
                  onChange={(e) => setHelperAge(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Sex *
                <select
                  value={helperSex}
                  onChange={(e) => setHelperSex(e.target.value as Sex)}
                  className={inputClass}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Optional ID Type
                <select
                  value={helperIdType}
                  onChange={(e) =>
                    setHelperIdType(e.target.value as 'None' | 'Ghana Card' | 'NHIS')
                  }
                  className={inputClass}
                >
                  <option value="None">Not Provided</option>
                  <option value="Ghana Card">Ghana Card</option>
                  <option value="NHIS">NHIS</option>
                </select>
              </label>
              {helperIdType !== 'None' && (
                <label className="block text-xs font-semibold text-charcoal-700">
                  {helperIdType} Number
                  <input
                    value={helperIdNumber}
                    onChange={(e) => setHelperIdNumber(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                    placeholder={`Enter ${helperIdType} number`}
                  />
                </label>
              )}
            </div>
          </section>

          {/* 3. Next of Kin & Emergency Contact */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              3. Good Samaritan Next of Kin &amp; Emergency Contact
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                NoK First Name *
                <input
                  value={nokFirstName}
                  onChange={(e) => setNokFirstName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                NoK Middle Name (Optional)
                <input
                  value={nokMiddleName}
                  onChange={(e) => setNokMiddleName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                NoK Last Name *
                <input
                  value={nokLastName}
                  onChange={(e) => setNokLastName(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                NoK Telephone *
                <input
                  value={nokTelephone}
                  onChange={(e) => setNokTelephone(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Additional Emergency Contact (Optional)
                <input
                  value={additionalEmergencyContact}
                  onChange={(e) => setAdditionalEmergencyContact(e.target.value)}
                  className={inputClass}
                  placeholder="Name &amp; phone if different from NoK"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Right Side Panel */}
        <div className="space-y-4">
          <div className="bg-hospital-white border border-charcoal-900 rounded-md p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-charcoal-900 uppercase">Urgent Clinical Alert Preview</span>
              <span className="px-1.5 py-0.5 bg-charcoal-900 text-hospital-white rounded font-semibold">
                URGENT
              </span>
            </div>
            <p className="text-xs text-charcoal-700 bg-hospital-surface p-3 rounded border border-charcoal-200 leading-relaxed">
              {previewSummary}
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-md bg-clinical-blue hover:bg-clinical-blue-hover disabled:opacity-60 text-hospital-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Dispatching...' : 'Log Case & Dispatch Urgent Alert'}
            </button>
          </div>

          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-3">
            <h3 className="text-sm font-bold text-charcoal-900">
              Pending Identity Follow-Up ({openCases.length})
            </h3>
            {openCases.length === 0 ? (
              <p className="text-xs text-charcoal-500">All emergency cases are linked.</p>
            ) : (
              <div className="space-y-2">
                {openCases.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded border border-charcoal-200 bg-hospital-surface flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-charcoal-900">{item.id}</div>
                      <div className="text-charcoal-500 truncate">
                        Helper: {item.helperFirstName} {item.helperLastName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpToDirectoryLink(item.id)}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded border border-clinical-blue text-clinical-blue font-medium hover:bg-clinical-tint"
                    >
                      <Link2 className="h-3 w-3" />
                      Link to MPI
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}