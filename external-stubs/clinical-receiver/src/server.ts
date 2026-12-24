import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

const PORT = Number(process.env.PORT ?? 5175);
const HOST = process.env.HOST?.trim() || '127.0.0.1';
const RELAY_URL = (process.env.RELAY_URL?.trim() || 'http://127.0.0.1:4000').replace(/\/$/, '');

const app = express();
app.use(express.static(publicDir));

app.get('/config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ relayUrl: RELAY_URL });
});

app.listen(PORT, HOST, () => {
  console.log(`[clinical-receiver-stub] Serving http://${HOST}:${PORT} (Relay: ${RELAY_URL})`);
});