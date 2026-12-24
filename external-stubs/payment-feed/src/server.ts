import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import type { PriceItem } from '../../../shared/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

const PORT = Number(process.env.PORT ?? 5174);
const HOST = process.env.HOST?.trim() || '127.0.0.1';

interface PriceAuditEntry {
  auditId: string;
  itemId: string;
  itemName: string;
  action: 'CREATED' | 'UPDATED';
  author: string;
  summary: string;
  changedAt: string;
}

const UPDATED_INIT = new Date().toISOString();

// Illustrative approximate (~GH₵) sample trial catalogue (matches web-frontdesk seed)
const prices: PriceItem[] = [
  { id: 'LAB-01', name: 'Full Blood Count (FBC)', category: 'Lab Test', unit: 'Per test', priceGhs: 85, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'LAB-02', name: 'Malaria Rapid Diagnostic Test (RDT)', category: 'Lab Test', unit: 'Per test', priceGhs: 35, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'LAB-03', name: 'Fasting Blood Sugar (FBS)', category: 'Lab Test', unit: 'Per test', priceGhs: 45, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'LAB-04', name: 'Urine Routine Examination (Urinalysis)', category: 'Lab Test', unit: 'Per test', priceGhs: 40, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'LAB-05', name: 'Liver Function Test (LFT)', category: 'Lab Test', unit: 'Panel', priceGhs: 160, nhisStatus: 'Partial', updatedAt: UPDATED_INIT },
  { id: 'LAB-06', name: 'Blood Grouping & Crossmatch', category: 'Lab Test', unit: 'Per test', priceGhs: 75, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },

  { id: 'SCN-01', name: 'Abdominal Ultrasound Scan', category: 'Scanning / Imaging', unit: 'Per scan', priceGhs: 180, nhisStatus: 'Partial', updatedAt: UPDATED_INIT },
  { id: 'SCN-02', name: 'Pelvic / Obstetric Ultrasound Scan', category: 'Scanning / Imaging', unit: 'Per scan', priceGhs: 150, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'SCN-03', name: 'Chest X-Ray', category: 'Scanning / Imaging', unit: 'Single view', priceGhs: 140, nhisStatus: 'Partial', updatedAt: UPDATED_INIT },
  { id: 'SCN-04', name: 'Head CT Scan', category: 'Scanning / Imaging', unit: 'Non-contrast', priceGhs: 750, nhisStatus: 'Not Covered', updatedAt: UPDATED_INIT },

  { id: 'MED-01', name: 'Paracetamol 500 mg', category: 'Medicine', unit: 'Pack of 10 tablets', priceGhs: 12, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-02', name: 'Amoxicillin 500 mg', category: 'Medicine', unit: 'Course of 15 capsules', priceGhs: 45, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-03', name: 'Artemether-Lumefantrine 20/120 mg (ACT)', category: 'Medicine', unit: 'Adult treatment pack', priceGhs: 55, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-04', name: 'Ibuprofen 400 mg', category: 'Medicine', unit: 'Strip of 10 tablets', priceGhs: 18, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-05', name: 'Omeprazole 20 mg', category: 'Medicine', unit: 'Strip of 14 capsules', priceGhs: 38, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-06', name: 'Metformin 500 mg', category: 'Medicine', unit: 'Pack of 30 tablets', priceGhs: 42, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-07', name: 'Amlodipine 5 mg', category: 'Medicine', unit: 'Pack of 30 tablets', priceGhs: 50, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-08', name: 'Cetirizine 10 mg', category: 'Medicine', unit: 'Strip of 10 tablets', priceGhs: 22, nhisStatus: 'Partial', updatedAt: UPDATED_INIT },
  { id: 'MED-09', name: 'Metronidazole 400 mg', category: 'Medicine', unit: 'Strip of 14 tablets', priceGhs: 25, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
  { id: 'MED-10', name: 'Oral Rehydration Salts (ORS)', category: 'Medicine', unit: 'Pack of 5 sachets', priceGhs: 20, nhisStatus: 'Covered', updatedAt: UPDATED_INIT },
];

const auditLog: PriceAuditEntry[] = [];

const UpdatePriceSchema = z.object({
  priceGhs: z.number().min(0).max(50000),
  nhisStatus: z.enum(['Covered', 'Partial', 'Not Covered']),
  author: z.string().trim().min(2).max(80),
});

const CreatePriceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(['Lab Test', 'Scanning / Imaging', 'Medicine']),
  unit: z.string().trim().min(1).max(60),
  priceGhs: z.number().min(0).max(50000),
  nhisStatus: z.enum(['Covered', 'Partial', 'Not Covered']),
  author: z.string().trim().min(2).max(80),
});

const app = express();

app.use(
  cors({
    origin: [
      'http://127.0.0.1:5173',
      'http://localhost:5173',
      'http://127.0.0.1:5174',
      'http://localhost:5174',
    ],
  })
);
app.use(express.json());
app.use(express.static(publicDir));

// Exact JSON feed polled by web-frontdesk (read-only on the front desk side)
app.get('/prices.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(prices);
});

app.get('/api/audit', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ entries: auditLog });
});

app.put('/api/prices/:id', (req, res) => {
  const id = String(req.params.id);
  const target = prices.find((p) => p.id === id);
  if (!target) {
    res.status(404).json({ error: 'Price item not found.' });
    return;
  }

  const parsed = UpdatePriceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid price update payload.', details: parsed.error.issues });
    return;
  }

  const oldPrice = target.priceGhs;
  const oldNhis = target.nhisStatus;
  const now = new Date().toISOString();

  target.priceGhs = parsed.data.priceGhs;
  target.nhisStatus = parsed.data.nhisStatus;
  target.updatedAt = now;

  const entry: PriceAuditEntry = {
    auditId: `PAUD-${Date.now().toString(36).toUpperCase()}`,
    itemId: target.id,
    itemName: target.name,
    action: 'UPDATED',
    author: parsed.data.author,
    summary: `~GH₵ ${oldPrice.toFixed(2)} (${oldNhis}) -> ~GH₵ ${target.priceGhs.toFixed(2)} (${target.nhisStatus})`,
    changedAt: now,
  };
  auditLog.unshift(entry);
  if (auditLog.length > 100) auditLog.splice(100);

  res.json({ ok: true, item: target, audit: entry });
});

app.post('/api/prices', (req, res) => {
  const parsed = CreatePriceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid new item payload.', details: parsed.error.issues });
    return;
  }

  const prefix =
    parsed.data.category === 'Lab Test'
      ? 'LAB'
      : parsed.data.category === 'Scanning / Imaging'
        ? 'SCN'
        : 'MED';
  const count = prices.filter((p) => p.category === parsed.data.category).length + 1;
  const id = `${prefix}-${String(count).padStart(2, '0')}`;
  const now = new Date().toISOString();

  const item: PriceItem = {
    id,
    name: parsed.data.name,
    category: parsed.data.category,
    unit: parsed.data.unit,
    priceGhs: parsed.data.priceGhs,
    nhisStatus: parsed.data.nhisStatus,
    updatedAt: now,
  };
  prices.unshift(item);

  const entry: PriceAuditEntry = {
    auditId: `PAUD-${Date.now().toString(36).toUpperCase()}`,
    itemId: item.id,
    itemName: item.name,
    action: 'CREATED',
    author: parsed.data.author,
    summary: `Added ${item.category} at ~GH₵ ${item.priceGhs.toFixed(2)} (${item.nhisStatus})`,
    changedAt: now,
  };
  auditLog.unshift(entry);

  res.status(201).json({ ok: true, item, audit: entry });
});

app.listen(PORT, HOST, () => {
  console.log(`[payment-feed-stub] Serving http://${HOST}:${PORT} (JSON feed: /prices.json)`);
});