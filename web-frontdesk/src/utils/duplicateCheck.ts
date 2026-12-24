import type { DuplicateCandidate, PatientRecord } from '../../../shared/types';
import { formatFullName } from './idHelpers';

export interface DuplicateProbe {
  firstName: string;
  lastName: string;
  telephone: string;
  ghanaCardNumber: string;
  nhisNumber: string;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, '');
const digitsOnly = (value: string) => value.replace(/\D/g, '');

export function findDuplicateCandidates(
  probe: DuplicateProbe,
  existing: PatientRecord[]
): DuplicateCandidate[] {
  const pFirst = normalize(probe.firstName);
  const pLast = normalize(probe.lastName);
  const pPhone = digitsOnly(probe.telephone);
  const pCard = normalize(probe.ghanaCardNumber);
  const pNhis = normalize(probe.nhisNumber);

  if (!pFirst && !pLast && pPhone.length < 7 && pCard.length < 5 && pNhis.length < 5) {
    return [];
  }

  const matches: DuplicateCandidate[] = [];

  for (const record of existing) {
    let score = 0;
    const reasons: string[] = [];

    if (pCard && record.ghanaCardNumber && normalize(record.ghanaCardNumber) === pCard) {
      score += 75;
      reasons.push('Exact Ghana Card match');
    }
    if (pNhis && record.nhisNumber && normalize(record.nhisNumber) === pNhis) {
      score += 70;
      reasons.push('Exact NHIS number match');
    }
    if (pPhone.length >= 7 && digitsOnly(record.telephone) === pPhone) {
      score += 55;
      reasons.push(`Same phone ending ${digitsOnly(record.telephone).slice(-4)}`);
    }
    if (pLast && normalize(record.lastName) === pLast) {
      score += 20;
      reasons.push('Same surname');
    }
    if (pFirst && normalize(record.firstName) === pFirst) {
      score += 18;
      reasons.push('Same first name');
    }

    if (score >= 38) {
      matches.push({
        patientId: record.id,
        fullName: formatFullName(record.firstName, record.middleName, record.lastName),
        score: Math.min(score, 99),
        reasons,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}