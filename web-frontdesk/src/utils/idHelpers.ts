export function nextHospitalId(prefix: 'SMM' | 'EMG', count: number): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(count).padStart(4, '0')}`;
}

export function formatFullName(
  firstName: string,
  middleName: string | undefined,
  lastName: string
): string {
  return [firstName, middleName, lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
}

export function maskIdentifier(value?: string): string {
  const clean = value?.trim();
  if (!clean) return 'Not provided';
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(clean.length - 4, 8))}-${clean.slice(-4)}`;
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function buildStandardSummary(input: {
  firstName: string;
  lastName: string;
  sex: string;
  age: number;
  ageUnit: string;
  bloodType: string;
  hasNhis: boolean;
  hasGhanaCard: boolean;
  sponsor?: string;
  nokFirst: string;
  nokLast: string;
}): string {
  const flags: string[] = [];
  if (input.hasNhis) flags.push('NHIS on file');
  if (input.hasGhanaCard) flags.push('Ghana Card recorded');
  if (input.sponsor?.trim()) flags.push(`Sponsor: ${input.sponsor.trim()}`);
  const flagText = flags.length ? flags.join(', ') : 'No ID/sponsor yet';
  return `${input.sex} (${input.age} ${input.ageUnit}, Blood: ${input.bloodType}). ${flagText}. NoK: ${input.nokFirst} ${input.nokLast}.`;
}

export function buildGoodSamaritanSummary(input: {
  observedSex: string;
  estimatedAgeRange?: string;
  arrivalNote?: string;
  helperName: string;
  helperTelephone: string;
}): string {
  const desc = [
    input.observedSex !== 'Unknown' ? input.observedSex.toLowerCase() : 'unidentified patient',
    input.estimatedAgeRange?.trim() ? `(~${input.estimatedAgeRange.trim()})` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const note = input.arrivalNote?.trim() ? ` ${input.arrivalNote.trim()}` : '';
  return `URGENT: Unidentified ${desc}.${note} Brought by ${input.helperName} (${input.helperTelephone}).`;
}