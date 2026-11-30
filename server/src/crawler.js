import { chromium } from 'playwright';
import { XMLParser } from 'fast-xml-parser';
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolvePublicUrl, sameOrigin } from './security.js';
import { STORAGE_PATH, MAX_PAGES, NAVIGATION_TIMEOUT_MS, MAX_SITEMAP_BYTES } from './config.js';
import { updateJob } from './store.js';
import { captureScreenshot } from './screenshots.js';

function normalize(raw, base, origin) {
  try {
    const u = new URL(raw, base);
    if (u.origin !== origin || !['http:', 'https:'].includes(u.protocol)) return null;
    if (u.pathname.match(/\.(?:pdf|png|jpe?g|gif|svg|webp|zip|mp4|mp3|css|js|woff2?)$/i)) return null;
    u.hash = '';
    u.searchParams.sort();
    if (u.pathname !== '/') u.pathname = u.pathname.replace(/\/+$/, '');
    return u.href;
  } catch { return null; }
}

async function readSitemap(rootUrl, origin, limit) {
  const sitemapUrl = new URL('/sitemap.xml', origin).href;
  try {
    await resolvePublicUrl(sitemapUrl);
    const response = await fetch(sitemapUrl, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('xml')) return [];
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > MAX_SITEMAP_BYTES) return [];
    const xml = await response.text();
    if (xml.length > MAX_SITEMAP_BYTES) return [];
    const parsed = new XMLParser().parse(xml);
    const list = parsed.urlset?.url || [];
    const entries = Array.isArray(list) ? list : [list];
    return entries.slice(0, limit).map(x => normalize(x.loc, rootUrl, origin)).filter(Boolean);
  } catch { return []; }
}

export async function runCrawl(jobId, config) {
  const root = await resolvePublicUrl(config.url);
  const origin = root.origin;
  const limit = Math.min(Math.max(Number(config.maxPages) || 20, 1), MAX_PAGES);
  const outputDir = path.join(STORAGE_PATH, jobId);
  await fs.mkdir(outputDir, { recursive: true });

  const seen = new Set([root.href]);
  const queue = [root.href];
  const sitemap = await readSitemap(root.href, origin, limit);
  for (const u of sitemap) if (!seen.has(u) && seen.size < limit) { seen.add(u); queue.push(u); }

  updateJob(jobId, { status: 'running', totalPages: queue.length });
  const browser = await chromium.launch({ headless: true });
  const pages = [];
  const modes = config.mode === 'both' ? ['desktop', 'mobile'] : [config.mode];

  try {
    for (let index = 0; index < queue.length && index < limit; index++) {
      const current = queue[index];
      let record = { url: current, title: '', statusCode: null, screenshots: {}, capturedAt: new Date().toISOString() };

      try {
        // Re-resolve before navigation; request interception also checks every HTTP destination.
        await resolvePublicUrl(current);
        const discoverContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const discoverPage = await discoverContext.newPage();
        discoverPage.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
        await discoverPage.route('**/*', async route => {
          const reqUrl = route.request().url();
          try {
            const parsed = new URL(reqUrl);
            if (!['http:', 'https:'].includes(parsed.protocol) || !sameOrigin(reqUrl, origin)) return route.abort();
            await resolvePublicUrl(reqUrl);
            await route.continue();
          } catch { await route.abort(); }
        });

        const response = await discoverPage.goto(current, { waitUntil: 'domcontentloaded', timeout: NAVIGATION_TIMEOUT_MS });
        await discoverPage.waitForTimeout(900);
        record.title = await discoverPage.title().catch(() => '');
        record.statusCode = response?.status() ?? null;

        const hrefs = await discoverPage.locator('a[href]').evaluateAll(as => as.map(a => a.href)).catch(() => []);
        for (const href of hrefs) {
          const normalized = normalize(href, current, origin);
          if (normalized && !seen.has(normalized) && seen.size < limit) {
            seen.add(normalized);
            queue.push(normalized);
          }
        }
        await discoverContext.close();

        for (const mode of modes) {
          const mobile = mode === 'mobile';
          const context = await browser.newContext({
            viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
            isMobile: mobile,
            hasTouch: mobile,
            deviceScaleFactor: 1
          });
          const page = await context.newPage();
          page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
          await page.route('**/*', async route => {
            const reqUrl = route.request().url();
            try {
              const parsed = new URL(reqUrl);
              if (!['http:', 'https:'].includes(parsed.protocol) || !sameOrigin(reqUrl, origin)) return route.abort();
              await resolvePublicUrl(reqUrl);
              await route.continue();
            } catch { await route.abort(); }
          });
          await page.goto(current, { waitUntil: 'domcontentloaded', timeout: NAVIGATION_TIMEOUT_MS });
          await page.waitForTimeout(900);
          record.screenshots[mode] = await captureScreenshot(page, outputDir, index + 1, mode);
          await context.close();
        }
      } catch (error) {
        record.error = String(error?.message || error).slice(0, 500);
      }

      pages.push(record);
      updateJob(jobId, {
        pages: [...pages],
        completedPages: index + 1,
        totalPages: Math.max(queue.length, index + 1),
        progress: Math.round(((index + 1) / Math.max(queue.length, 1)) * 100)
      });
    }
  } finally {
    await browser.close();
  }

  await fs.writeFile(path.join(outputDir, 'report.json'), JSON.stringify({
    app: 'SiteSnap AI',
    target: root.href,
    createdAt: new Date().toISOString(),
    pages
  }, null, 2));
  return { pages, outputDir };
}
