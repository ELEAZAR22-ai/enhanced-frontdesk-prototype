import type {
  GoodSamaritanRecord,
  PatientRecord,
  PriceItem,
} from '../../../shared/types';

// Synthetic placeholder records only — zero real patient data (Act 843 safe).
export const INITIAL_PATIENTS: PatientRecord[] = [
  {
    id: 'SMM-2026-0001',
    recordType: 'standard',
    firstName: 'Ama',
    middleName: 'Serwaa',
    lastName: 'Mensah',
    sex: 'Female',
    age: 29,
    ageUnit: 'years',
    bloodType: 'O+',
    telephone: '0240004821',
    email: 'ama.mensah@example.com',
    ghanaCardNumber: 'GHA-000123456-7',
    nhisNumber: '8492014891',
    sponsoringOrganization: '',
    nextOfKin: {
      firstName: 'Yaw',
      lastName: 'Mensah',
      telephone: '0240009912',
    },
    qrChannel: 'whatsapp',
    clinicalAlertStatus: 'sent',
    aiIntakeSummary:
      'Returning-ready adult female (29 yrs, O+), NHIS on file. NoK: Yaw Mensah.',
    createdAt: '2026-12-20T08:15:00Z',
  },
  {
    id: 'SMM-2026-0002',
    recordType: 'standard',
    firstName: 'Kwame',
    lastName: 'Boateng',
    sex: 'Male',
    age: 44,
    ageUnit: 'years',
    bloodType: 'A+',
    telephone: '0200007745',
    ghanaCardNumber: 'GHA-000998812-3',
    sponsoringOrganization: 'Odorkor Traders Union',
    nextOfKin: {
      firstName: 'Akua',
      lastName: 'Boateng',
      telephone: '0200007746',
    },
    qrChannel: 'sms',
    clinicalAlertStatus: 'sent',
    aiIntakeSummary:
      'Adult male (44 yrs, A+), Ghana Card verified, corporate sponsor listed. NoK: Akua Boateng.',
    createdAt: '2026-12-20T09:05:00Z',
  },
  {
    id: 'SMM-2026-0003',
    recordType: 'standard',
    firstName: 'Abena',
    lastName: 'Osei',
    sex: 'Female',
    age: 7,
    ageUnit: 'years',
    bloodType: 'Unknown',
    telephone: '0550003318',
    nhisNumber: '5120983318',
    nextOfKin: {
      firstName: 'Kwadwo',
      middleName: 'Poku',
      lastName: 'Osei',
      telephone: '0550003318',
    },
    qrChannel: 'physical_fallback',
    clinicalAlertStatus: 'sent',
    aiIntakeSummary:
      'Pediatric female (7 yrs), NHIS on file, physical card fallback selected. Guardian: Kwadwo Poku Osei.',
    createdAt: '2026-12-20T09:42:00Z',
  },
  {
    id: 'SMM-2026-0004',
    recordType: 'standard',
    firstName: 'Yaw',
    lastName: 'Darko',
    sex: 'Male',
    age: 63,
    ageUnit: 'years',
    bloodType: 'B+',
    telephone: '0270006120',
    ghanaCardNumber: 'GHA-000441122-9',
    nhisNumber: '6601934120',
    nextOfKin: {
      firstName: 'Efua',
      lastName: 'Darko',
      telephone: '0270006121',
    },
    qrChannel: 'physical_fallback',
    clinicalAlertStatus: 'sent',
    aiIntakeSummary:
      'Older adult male (63 yrs, B+), both Ghana Card and NHIS recorded. Physical card fallback selected.',
    createdAt: '2026-12-20T10:18:00Z',
  },
];

export const INITIAL_GOOD_SAMARITAN: GoodSamaritanRecord[] = [
  {
    id: 'EMG-2026-0001',
    recordType: 'good_samaritan',
    observedSex: 'Male',
    estimatedAgeRange: '30-40 yrs',
    arrivalNote: 'Unconscious adult male brought from Odorkor market junction.',
    helperFirstName: 'Kofi',
    helperLastName: 'Asante',
    helperTelephone: '0240005501',
    helperAge: 36,
    helperSex: 'Male',
    helperIdType: 'Ghana Card',
    helperIdNumber: 'GHA-000771234-5',
    helperNextOfKin: {
      firstName: 'Gifty',
      lastName: 'Asante',
      telephone: '0240005509',
    },
    additionalEmergencyContact: 'Market Security Desk — 0300001122',
    status: 'open',
    clinicalAlertStatus: 'urgent_sent',
    aiIntakeSummary:
      'URGENT: Unidentified adult male (~30-40 yrs) arrived unconscious from Odorkor market junction. Helper: Kofi Asante (0240005501).',
    createdAt: '2026-12-20T10:40:00Z',
  },
];

// Approximate sample GHc prices strictly for UI trial; NHIS flags are illustrative.
const UPDATED = '2026-12-20T08:00:00Z';

export const INITIAL_PRICES: PriceItem[] = [
  // Lab Tests (6)
  { id: 'LAB-01', name: 'Full Blood Count (FBC)', category: 'Lab Test', unit: 'Per test', priceGhs: 85, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'LAB-02', name: 'Malaria Rapid Diagnostic Test (RDT)', category: 'Lab Test', unit: 'Per test', priceGhs: 35, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'LAB-03', name: 'Fasting Blood Sugar (FBS)', category: 'Lab Test', unit: 'Per test', priceGhs: 45, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'LAB-04', name: 'Urine Routine Examination (Urinalysis)', category: 'Lab Test', unit: 'Per test', priceGhs: 40, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'LAB-05', name: 'Liver Function Test (LFT)', category: 'Lab Test', unit: 'Panel', priceGhs: 160, nhisStatus: 'Partial', updatedAt: UPDATED },
  { id: 'LAB-06', name: 'Blood Grouping & Crossmatch', category: 'Lab Test', unit: 'Per test', priceGhs: 75, nhisStatus: 'Covered', updatedAt: UPDATED },

  // Scanning / Imaging (4)
  { id: 'SCN-01', name: 'Abdominal Ultrasound Scan', category: 'Scanning / Imaging', unit: 'Per scan', priceGhs: 180, nhisStatus: 'Partial', updatedAt: UPDATED },
  { id: 'SCN-02', name: 'Pelvic / Obstetric Ultrasound Scan', category: 'Scanning / Imaging', unit: 'Per scan', priceGhs: 150, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'SCN-03', name: 'Chest X-Ray', category: 'Scanning / Imaging', unit: 'Single view', priceGhs: 140, nhisStatus: 'Partial', updatedAt: UPDATED },
  { id: 'SCN-04', name: 'Head CT Scan', category: 'Scanning / Imaging', unit: 'Non-contrast', priceGhs: 750, nhisStatus: 'Not Covered', updatedAt: UPDATED },

  // Medicines (10)
  { id: 'MED-01', name: 'Paracetamol 500 mg', category: 'Medicine', unit: 'Pack of 10 tablets', priceGhs: 12, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-02', name: 'Amoxicillin 500 mg', category: 'Medicine', unit: 'Course of 15 capsules', priceGhs: 45, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-03', name: 'Artemether-Lumefantrine 20/120 mg (ACT)', category: 'Medicine', unit: 'Adult treatment pack', priceGhs: 55, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-04', name: 'Ibuprofen 400 mg', category: 'Medicine', unit: 'Strip of 10 tablets', priceGhs: 18, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-05', name: 'Omeprazole 20 mg', category: 'Medicine', unit: 'Strip of 14 capsules', priceGhs: 38, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-06', name: 'Metformin 500 mg', category: 'Medicine', unit: 'Pack of 30 tablets', priceGhs: 42, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-07', name: 'Amlodipine 5 mg', category: 'Medicine', unit: 'Pack of 30 tablets', priceGhs: 50, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-08', name: 'Cetirizine 10 mg', category: 'Medicine', unit: 'Strip of 10 tablets', priceGhs: 22, nhisStatus: 'Partial', updatedAt: UPDATED },
  { id: 'MED-09', name: 'Metronidazole 400 mg', category: 'Medicine', unit: 'Strip of 14 tablets', priceGhs: 25, nhisStatus: 'Covered', updatedAt: UPDATED },
  { id: 'MED-10', name: 'Oral Rehydration Salts (ORS)', category: 'Medicine', unit: 'Pack of 5 sachets', priceGhs: 20, nhisStatus: 'Covered', updatedAt: UPDATED },
];