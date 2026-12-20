import express from 'express';
import { readFile } from 'node:fs/promises';

const app = express();
app.use(express.json({ limit: '1mb' }));
const port = Number(process.env.PORT || 8001);
const importUrl = process.env.API_IMPORT_URL || 'http://localhost:8000/api/catalog/import/';
const token = process.env.CATALOG_IMPORT_TOKEN || '';

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'readnext-catalogue' }));
app.post('/sync', async (_req, res) => {
  try {
    const books = JSON.parse(await readFile(new URL('./books.json', import.meta.url), 'utf8'));
    const response = await fetch(importUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-catalog-token': token },
      body: JSON.stringify({ books }),
    });
    const body = await response.json();
    res.status(response.status).json(body);
  } catch (error) {
    res.status(502).json({ detail: 'Catalogue sync failed', error: error.message });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`ReadNext catalogue service listening on ${port}`);
  if (process.env.SYNC_ON_START === 'true') {
    setTimeout(async () => {
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        try {
          const response = await fetch(`http://localhost:${port}/sync`, { method: 'POST' });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(`sync returned ${response.status}: ${JSON.stringify(body)}`);
          console.log('Sample catalogue loaded');
          return;
        } catch (error) {
          console.error(`Catalogue sync attempt ${attempt} failed: ${error.message}`);
          await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
        }
      }
    }, 1000);
  }
});
