# SiteSnap AI

Local-first web application for crawling an authorized public website, capturing full-page desktop/mobile screenshots, building contact sheets, and exporting PDF + ZIP reports.

## Stack
- React + Vite frontend
- Node.js + Express backend
- Playwright Chromium browser automation
- Sharp image processing
- PDFKit PDF generation
- Archiver ZIP export

No paid APIs. No AI API is required.

## Requirements
- Node.js 22.12+ recommended
- npm
- Windows, macOS, or Linux
- Chromium installed by Playwright

## Quick start (Windows PowerShell)

```powershell
# 1. Extract the ZIP and enter the project folder
cd sitesnap-ai

# 2. Install backend dependencies and Chromium
cd server
npm install
npx playwright install chromium
Copy-Item .env.example .env
cd ..

# 3. Install frontend dependencies
cd client
npm install
Copy-Item .env.example .env
cd ..

# 4. Terminal 1: backend
cd server
npm run dev

# 5. Terminal 2: frontend
cd client
npm run dev
```

Open http://localhost:5173

For macOS/Linux, use `cp .env.example .env` instead of `Copy-Item`.

## How to use
1. Enter a public website URL you own or are authorized to inspect.
2. Choose a page limit and desktop/mobile/both capture mode.
3. Start the scan.
4. Watch progress and browse screenshots.
5. Download the ZIP, PDF, contact sheets, or JSON report.

## Important limitations
- Discovers pages through `sitemap.xml` and same-origin anchor links rendered in the browser.
- Does not guess every hidden route or click every interactive control.
- Does not bypass authentication, CAPTCHAs, paywalls, or access controls.
- Initial version keeps jobs in memory; restarting the backend loses job status. Files remain on disk.
- Public deployment requires additional hardening: isolated browser workers, network-level egress filtering, authentication, quotas, rate limits, persistent jobs, and a production SSRF review.

## Security
This app is intended for authorized public websites. The backend:
- accepts only HTTP/HTTPS URLs;
- blocks private, loopback, link-local, multicast, and reserved IP destinations;
- revalidates DNS and destinations on browser requests and redirects;
- blocks cross-origin browser requests by default;
- limits pages, response sizes, navigation time, and concurrency (one scan at a time per process).

These are defense-in-depth measures, not a substitute for network-level egress restrictions when exposing the service publicly. Run the crawler in a container/VM with outbound network rules that deny private/internal address ranges.

## API
- `GET /api/health`
- `POST /api/jobs` body: `{ "url": "...", "maxPages": 20, "mode": "both" }`
- `GET /api/jobs/:id`
- `GET /api/jobs/:id/screenshots/:mode/:filename`
- `GET /api/jobs/:id/download/:file` where file is `zip`, `pdf`, `desktop`, `mobile`, or `report`

## License
The application code in this project is provided under the MIT License. Dependencies retain their own licenses; see their respective projects.


## Deployment

See [DEPLOY_FREE_NETLIFY_RENDER.md](./DEPLOY_FREE_NETLIFY_RENDER.md) for the beginner-friendly free Netlify + Render deployment guide.
