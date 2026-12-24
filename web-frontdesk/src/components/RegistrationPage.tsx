import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Send } from 'lucide-react';
import type {
  BloodType,
  OcrExtractionFields,
  PatientRecord,
  QrChannel,
  Sex,
} from '../../../shared/types';
import { findDuplicateCandidates } from '../utils/duplicateCheck';
import { buildStandardSummary, nextHospitalId } from '../utils/idHelpers';

interface RegistrationPageProps {
  existingPatients: PatientRecord[];
  prefillFromOcr: OcrExtractionFields | null;
  onClearOcrPrefill: () => void;
  onSavePatient: (patient: PatientRecord) => Promise<void>;
  onOpenExistingPatient: (patientId: string) => void;
}

const BLOOD_TYPES: BloodType[] = [
  'Unknown',
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
];

export default function RegistrationPage({
  existingPatients,
  prefillFromOcr,
  onClearOcrPrefill,
  onSavePatient,
  onOpenExistingPatient,
}: RegistrationPageProps) {
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [sex, setSex] = useState<Sex>('Female');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState<'years' | 'months'>('years');
  const [bloodType, setBloodType] = useState<BloodType>('Unknown');

  const [telephone, setTelephone] = useState('');
  const [email, setEmail] = useState('');
  const [ghanaCardNumber, setGhanaCardNumber] = useState('');
  const [nhisNumber, setNhisNumber] = useState('');
  const [sponsoringOrganization, setSponsoringOrganization] = useState('');

  const [nokFirstName, setNokFirstName] = useState('');
  const [nokMiddleName, setNokMiddleName] = useState('');
  const [nokLastName, setNokLastName] = useState('');
  const [nokTelephone, setNokTelephone] = useState('');
  const [nokEmail, setNokEmail] = useState('');

  const [qrChannel, setQrChannel] = useState<QrChannel>('whatsapp');
  const [ignoredIds, setIgnoredIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!prefillFromOcr) return;
    setFirstName(prefillFromOcr.firstName.value);
    setMiddleName(prefillFromOcr.middleName.value);
    setLastName(prefillFromOcr.lastName.value);
    if (
      prefillFromOcr.sex.value === 'Male' ||
      prefillFromOcr.sex.value === 'Female' ||
      prefillFromOcr.sex.value === 'Other'
    ) {
      setSex(prefillFromOcr.sex.value);
    }
    setAge(prefillFromOcr.age.value);
    if (BLOOD_TYPES.includes(prefillFromOcr.bloodType.value as BloodType)) {
      setBloodType(prefillFromOcr.bloodType.value as BloodType);
    }
    setTelephone(prefillFromOcr.telephone.value);
    setEmail(prefillFromOcr.email.value);
    setGhanaCardNumber(prefillFromOcr.ghanaCardNumber.value);
    setNhisNumber(prefillFromOcr.nhisNumber.value);
    setSponsoringOrganization(prefillFromOcr.sponsoringOrganization.value);
    setNokFirstName(prefillFromOcr.nokFirstName.value);
    setNokMiddleName(prefillFromOcr.nokMiddleName.value);
    setNokLastName(prefillFromOcr.nokLastName.value);
    setNokTelephone(prefillFromOcr.nokTelephone.value);
    setNokEmail(prefillFromOcr.nokEmail.value);
    onClearOcrPrefill();
  }, [prefillFromOcr, onClearOcrPrefill]);

  const candidates = useMemo(() => {
    return findDuplicateCandidates(
      { firstName, lastName, telephone, ghanaCardNumber, nhisNumber },
      existingPatients
    ).filter((c) => !ignoredIds.includes(c.patientId));
  }, [firstName, lastName, telephone, ghanaCardNumber, nhisNumber, existingPatients, ignoredIds]);

  const resetForm = () => {
    setFirstName('');
    setMiddleName('');
    setLastName('');
    setSex('Female');
    setAge('');
    setAgeUnit('years');
    setBloodType('Unknown');
    setTelephone('');
    setEmail('');
    setGhanaCardNumber('');
    setNhisNumber('');
    setSponsoringOrganization('');
    setNokFirstName('');
    setNokMiddleName('');
    setNokLastName('');
    setNokTelephone('');
    setNokEmail('');
    setQrChannel('whatsapp');
    setIgnoredIds([]);
    setErrorMsg('');
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedAge = Number(age);
    if (!firstName.trim() || !lastName.trim() || !telephone.trim()) {
      setErrorMsg('Please enter the patient first name, last name, and telephone number.');
      return;
    }
    if (!age.trim() || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130) {
      setErrorMsg('Please enter a valid numeric age.');
      return;
    }
    if (!nokFirstName.trim() || !nokLastName.trim() || !nokTelephone.trim()) {
      setErrorMsg('Please complete the required Next of Kin name and telephone number.');
      return;
    }

    setSubmitting(true);
    try {
      const id = nextHospitalId('SMM', existingPatients.length + 1);
      const record: PatientRecord = {
        id,
        recordType: 'standard',
        firstName: firstName.trim(),
        middleName: middleName.trim() || undefined,
        lastName: lastName.trim(),
        sex,
        age: parsedAge,
        ageUnit,
        bloodType,
        telephone: telephone.trim(),
        email: email.trim() || undefined,
        ghanaCardNumber: ghanaCardNumber.trim() || undefined,
        nhisNumber: nhisNumber.trim() || undefined,
        sponsoringOrganization: sponsoringOrganization.trim() || undefined,
        nextOfKin: {
          firstName: nokFirstName.trim(),
          middleName: nokMiddleName.trim() || undefined,
          lastName: nokLastName.trim(),
          telephone: nokTelephone.trim(),
          email: nokEmail.trim() || undefined,
        },
        qrChannel,
        clinicalAlertStatus: 'pending',
        aiIntakeSummary: buildStandardSummary({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          sex,
          age: parsedAge,
          ageUnit,
          bloodType,
          hasNhis: Boolean(nhisNumber.trim()),
          hasGhanaCard: Boolean(ghanaCardNumber.trim()),
          sponsor: sponsoringOrganization,
          nokFirst: nokFirstName.trim(),
          nokLast: nokLastName.trim(),
        }),
        createdAt: new Date().toISOString(),
      };
      await onSavePatient(record);
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1 w-full h-10 px-3 text-sm bg-hospital-white border border-charcoal-300 rounded-md text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-clinical-blue/30 focus:border-clinical-blue';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-charcoal-900">Standard Patient Registration</h2>
          <p className="text-sm text-charcoal-500">
            Creates an in-memory Master Patient ID and dispatches an alert to the external clinical link.
          </p>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-charcoal-300 rounded-md bg-hospital-white text-charcoal-700 hover:bg-hospital-surface"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Form
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-md border border-charcoal-900 bg-charcoal-900/5 text-sm text-charcoal-900 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left Form Column */}
        <div className="xl:col-span-2 space-y-5">
          {/* 1. Patient Identity */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              1. Patient Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                First Name *
                <input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={inputClass}
                  placeholder="e.g., Ama"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Middle Name (Optional)
                <input
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  className={inputClass}
                  placeholder="If applicable"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Last Name *
                <input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={inputClass}
                  placeholder="e.g., Mensah"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Sex *
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Sex)}
                  className={inputClass}
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Age *
                <input
                  type="number"
                  min={0}
                  max={130}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="29"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Age Unit
                <select
                  value={ageUnit}
                  onChange={(e) => setAgeUnit(e.target.value as 'years' | 'months')}
                  className={inputClass}
                >
                  <option value="years">Years</option>
                  <option value="months">Months</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Blood Type (Optional)
                <select
                  value={bloodType}
                  onChange={(e) => setBloodType(e.target.value as BloodType)}
                  className={inputClass}
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* 2. Contact & IDs */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              2. Contact, National IDs &amp; Sponsor
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Telephone Number *
                <input
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="0240000000"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Patient Email / Gmail (Optional)
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                  placeholder="patient@example.com"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Ghana Card Number (Optional)
                <input
                  value={ghanaCardNumber}
                  onChange={(e) => setGhanaCardNumber(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="GHA-000000000-0"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                NHIS Number (Optional)
                <input
                  value={nhisNumber}
                  onChange={(e) => setNhisNumber(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="Enter NHIS ID if available"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-charcoal-700">
              Sponsoring Organization / Insurer (Optional)
              <input
                value={sponsoringOrganization}
                onChange={(e) => setSponsoringOrganization(e.target.value)}
                className={inputClass}
                placeholder="Public or private institution / corporate sponsor"
              />
            </label>
          </section>

          {/* 3. Next of Kin */}
          <section className="bg-hospital-white border border-charcoal-300 rounded-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-clinical-blue uppercase tracking-wide border-b border-charcoal-200 pb-2">
              3. Next of Kin (Emergency Contact)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                First Name *
                <input
                  value={nokFirstName}
                  onChange={(e) => setNokFirstName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Middle Name (Optional)
                <input
                  value={nokMiddleName}
                  onChange={(e) => setNokMiddleName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Last Name *
                <input
                  value={nokLastName}
                  onChange={(e) => setNokLastName(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-charcoal-700">
                Next of Kin Telephone *
                <input
                  value={nokTelephone}
                  onChange={(e) => setNokTelephone(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  placeholder="0240000000"
                />
              </label>
              <label className="block text-xs font-semibold text-charcoal-700">
                Next of Kin Email / Gmail (Optional)
                <input
                  type="email"
                  value={nokEmail}
                  onChange={(e) => setNokEmail(e.target.value)}
                  className={inputClass}
                  placeholder="nextofkin@example.com"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Right Side Panel */}
        <div className="space-y-4">
          {/* Duplicate Check */}
          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-3">
            <h3 className="text-sm font-bold text-charcoal-900">Duplicate Record Check</h3>
            {candidates.length === 0 ? (
              <div className="flex items-start gap-2 text-xs text-medical-green bg-medical-green-tint border border-medical-green/30 rounded p-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>No likely duplicates detected yet in the current session index.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {candidates.map((cand) => (
                  <div
                    key={cand.patientId}
                    className="p-3 rounded border border-clinical-blue/40 bg-clinical-tint space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-charcoal-900">
                      <span>{cand.fullName}</span>
                      <span className="tabular-nums text-clinical-blue">~{cand.score}%</span>
                    </div>
                    <div className="text-[11px] font-mono text-charcoal-500">
                      {cand.patientId}
                    </div>
                    <ul className="text-xs text-charcoal-700 list-disc pl-4">
                      {cand.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenExistingPatient(cand.patientId)}
                        className="px-2.5 py-1 text-xs rounded bg-clinical-blue text-hospital-white font-medium"
                      >
                        Open Record
                      </button>
                      <button
                        type="button"
                        onClick={() => setIgnoredIds((prev) => [...prev, cand.patientId])}
                        className="px-2.5 py-1 text-xs rounded border border-charcoal-300 bg-hospital-white text-charcoal-700"
                      >
                        Keep Separate
                      </button>
                    </div>
                  </div>
                ))}
                <p className="text-[11px] text-charcoal-500">
                  Records are not merged automatically; staff make the final decision.
                </p>
              </div>
            )}
          </div>

          {/* QR Delivery Choice */}
          <div className="bg-hospital-white border border-charcoal-300 rounded-md p-4 space-y-3">
            <h3 className="text-sm font-bold text-charcoal-900">Cardless QR Pass Option</h3>
            <div className="space-y-2 text-xs text-charcoal-700">
              {(
                [
                  { id: 'whatsapp', label: 'Generate QR — WhatsApp delivery preview' },
                  { id: 'sms', label: 'Generate QR — SMS delivery preview' },
                  { id: 'physical_fallback', label: 'Physical card fallback (no smartphone)' },
                  { id: 'none', label: 'Skip QR pass for now' },
                ] as const
              ).map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="qrChannel"
                    checked={qrChannel === opt.id}
                    onChange={() => setQrChannel(opt.id)}
                    className="accent-clinical-blue"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-md bg-clinical-blue hover:bg-clinical-blue-hover disabled:opacity-60 text-hospital-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Saving & Alerting...' : 'Save Patient & Send Clinical Alert'}
          </button>
        </div>
      </div>
    </form>
  );
}