export type Sex = 'Male' | 'Female' | 'Other';

export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-'
  | 'Unknown';

export type QrChannel = 'whatsapp' | 'sms' | 'physical_fallback' | 'none';

export type PriceCategory = 'Lab Test' | 'Scanning / Imaging' | 'Medicine';

export type NhisStatus = 'Covered' | 'Partial' | 'Not Covered';

export type NavTab =
  | 'overview'
  | 'register'
  | 'good_samaritan'
  | 'directory'
  | 'prices'
  | 'qr_pass'
  | 'outage_ocr';

export interface NextOfKin {
  firstName: string;
  middleName?: string;
  lastName: string;
  telephone: string;
  email?: string;
}

export interface PatientRecord {
  id: string;
  recordType: 'standard';
  firstName: string;
  middleName?: string;
  lastName: string;
  sex: Sex;
  age: number;
  ageUnit: 'years' | 'months';
  bloodType: BloodType;
  telephone: string;
  email?: string;
  ghanaCardNumber?: string;
  nhisNumber?: string;
  sponsoringOrganization?: string;
  nextOfKin: NextOfKin;
  qrChannel: QrChannel;
  clinicalAlertStatus: 'sent' | 'queued_stub_offline' | 'pending';
  aiIntakeSummary: string;
  linkedEmergencyId?: string;
  createdAt: string;
}

export interface GoodSamaritanRecord {
  id: string;
  recordType: 'good_samaritan';
  observedSex: Sex | 'Unknown';
  estimatedAgeRange?: string;
  arrivalNote?: string;
  helperFirstName: string;
  helperMiddleName?: string;
  helperLastName: string;
  helperTelephone: string;
  helperAge: number;
  helperSex: Sex;
  helperIdType: 'None' | 'Ghana Card' | 'NHIS';
  helperIdNumber?: string;
  helperNextOfKin: {
    firstName: string;
    middleName?: string;
    lastName: string;
    telephone: string;
  };
  additionalEmergencyContact?: string;
  status: 'open' | 'linked';
  linkedPatientId?: string;
  clinicalAlertStatus: 'urgent_sent' | 'queued_stub_offline' | 'pending';
  aiIntakeSummary: string;
  createdAt: string;
}

export type AnyHospitalRecord = PatientRecord | GoodSamaritanRecord;

export interface PriceItem {
  id: string;
  name: string;
  category: PriceCategory;
  unit: string;
  priceGhs: number;
  nhisStatus: NhisStatus;
  updatedAt: string;
}

export interface ClinicalAlertPayload {
  alertId: string;
  priority: 'NORMAL' | 'URGENT';
  recordId: string;
  recordType: 'standard' | 'good_samaritan';
  displayName: string;
  identifiersMasked: string;
  summary: string;
  dispatchedAt: string;
}

export interface DuplicateCandidate {
  patientId: string;
  fullName: string;
  score: number;
  reasons: string[];
}

export interface OcrField {
  value: string;
  confidence: 'high' | 'check';
}

export interface OcrExtractionFields {
  firstName: OcrField;
  middleName: OcrField;
  lastName: OcrField;
  sex: OcrField;
  age: OcrField;
  bloodType: OcrField;
  telephone: OcrField;
  email: OcrField;
  ghanaCardNumber: OcrField;
  nhisNumber: OcrField;
  sponsoringOrganization: OcrField;
  nokFirstName: OcrField;
  nokMiddleName: OcrField;
  nokLastName: OcrField;
  nokTelephone: OcrField;
  nokEmail: OcrField;
}

export interface OcrExtractionResult {
  sheetId: string;
  imageDataUrl: string;
  source: 'mobile_qr_sync' | 'pc_upload';
  recordType: 'standard' | 'good_samaritan';
  capturedAt: string;
  fields: OcrExtractionFields;
  rawNotes?: string;
}