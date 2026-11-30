import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PORT, CLIENT_ORIGIN, STORAGE_PATH, MAX_PAGES, MAX_CONCURRENT_JOBS } from './config.js';
import { createJob, getJob, updateJob, acquireJobSlot, releaseJobSlot } from './store.js';
import { resolvePublicUrl } from './security.js';
import { runCrawl } from './crawler.js';
import { createContactSheet, createPdf, createZip } from './exports.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: CLIENT_ORIGIN }));
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: 'SiteSnap AI' }));

  app.post('/api/jobs', async (req, res) => {
    let slot = false;
    try {
      const { url, mode = 'desktop' } = req.body || {};
      const maxPages = Math.min(Math.max(Number(req.body?.maxPages || 20), 1), MAX_PAGES);
      if (typeof url !== 'string' || !url.trim()) return res.status(400).json({ error: 'Website URL is required.' });
      if (!['desktop', 'mobile', 'both'].includes(mode)) return res.status(400).json({ error: 'Capture mode must be desktop, mobile, or both.' });
      const validated = await resolvePublicUrl(url.trim());
      slot = acquireJobSlot(MAX_CONCURRENT_JOBS);
      if (!slot) return res.status(429).json({ error: 'A scan is already running. Please try again shortly.' });

      const id = randomUUID();
      createJob(id, { url: validated.href, maxPages, mode });
      res.status(202).json({ jobId: id, status: 'queued' });

      void (async () => {
        try {
          const { pages, outputDir } = await runCrawl(id, { url: validated.href, maxPages, mode });
          updateJob(id, { status: 'processing-exports' });
          if (mode !== 'mobile') await createContactSheet(pages, outputDir, 'desktop');
          if (mode !== 'desktop') await createContactSheet(pages, outputDir, 'mobile');
          await createPdf(pages, outputDir, validated.href);
          await createZip(outputDir);
          updateJob(id, { status: 'completed', progress: 100 });
        } catch (error) {
          updateJob(id, { status: 'failed', error: String(error?.message || error).slice(0, 500) });
        } finally {
          releaseJobSlot();
        }
      })();
    } catch (error) {
      if (slot) releaseJobSlot();
      res.status(400).json({ error: error.message || 'Unable to start scan.' });
    }
  });

  app.get('/api/jobs/:id', (req, res) => {
    const job = getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found. Jobs are held in memory until the server restarts.' });
    res.json(job);
  });

  app.get('/api/jobs/:id/screenshots/:mode/:filename', async (req, res) => {
    const { id, mode, filename } = req.params;
    if (!/^[0-9a-f-]{36}$/i.test(id) || !['desktop', 'mobile'].includes(mode) || !/^page-\\d{3,}\\.png$/.test(filename)) {
      return res.status(400).json({ error: 'Invalid screenshot path.' });
    }
    if (!getJob(id)) return res.status(404).json({ error: 'Job not found.' });
    const full = path.resolve(STORAGE_PATH, id, mode, filename);
    const expected = path.resolve(STORAGE_PATH, id, mode) + path.sep;
    if (!full.startsWith(expected)) return res.status(400).json({ error: 'Invalid path.' });
    try {
      await fs.access(full);
      res.type('png').sendFile(full);
    } catch { res.status(404).json({ error: 'Screenshot not found.' }); }
  });

  app.get('/api/jobs/:id/download/:kind', async (req, res) => {
    const { id, kind } = req.params;
    const allowed = {
      zip: 'sitesnap-export.zip',
      pdf: 'website-report.pdf',
      desktop: 'desktop-contact-sheet.png',
      mobile: 'mobile-contact-sheet.png',
      report: 'report.json'
    };
    if (!/^[0-9a-f-]{36}$/i.test(id) || !allowed[kind]) return res.status(400).json({ error: 'Invalid download request.' });
    const job = getJob(id);
    if (!job || !['completed'].includes(job.status)) return res.status(404).json({ error: 'Completed job not found.' });
    const full = path.resolve(STORAGE_PATH, id, allowed[kind]);
    try { await fs.access(full); res.download(full, allowed[kind]); }
    catch { res.status(404).json({ error: 'Export file not found.' }); }
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });
  return app;
}

export function startServer() {
  const app = createApp();
  return app.listen(PORT, () => console.log(`SiteSnap AI API listening at http://localhost:${PORT}`));
}
