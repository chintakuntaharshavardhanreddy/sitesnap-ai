# SiteSnap AI — free Netlify + Render deployment

This project uses:
- Netlify for the React/Vite frontend
- Render Docker Web Service for the Express + Playwright backend
- GitHub as the source repository

## Important free-tier limitations

Render Free web services sleep after 15 minutes without inbound traffic and can take about a minute to wake. Their filesystem is ephemeral: files and in-memory job records can disappear after a restart, redeploy, or spin-down. Download the ZIP/PDF promptly after a scan. This setup is for a hackathon/demo, not production storage.

The free Render instance has limited CPU and memory. Start with a small page limit (5–10) and one scan at a time. Large sites or heavy pages may time out or run out of memory.

The API has no user authentication in this prototype. Do not publish it as an unrestricted public crawling service or use it to scan private, authenticated, or sensitive sites. Only scan public sites you own or are authorized to inspect. The existing URL checks are defense-in-depth, not a complete production SSRF boundary.

## 1. Extract and push the project to GitHub

1. Extract `sitesnap-ai-deploy.zip`.
2. Open the extracted `sitesnap-ai` folder.
3. Create a new empty GitHub repository, for example `sitesnap-ai`. Do not add a README or license in GitHub because these are already in this folder.
4. Open PowerShell in the `sitesnap-ai` folder and run:

```powershell
git init
git add .
git commit -m "Prepare SiteSnap AI for deployment"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/sitesnap-ai.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. If Git asks you to sign in, complete the browser sign-in. Do not put passwords or tokens in the command.

## 2. Deploy the backend on Render

1. Sign in at https://dashboard.render.com/.
2. Choose **New + → Blueprint**.
3. Connect GitHub and select the `sitesnap-ai` repository.
4. Render should detect `render.yaml`. Review the service and select the **Free** plan.
5. When asked for `CLIENT_ORIGIN`, temporarily enter `https://example.netlify.app` if you have not created the Netlify site yet. You will update it with the real Netlify URL in step 4.
6. Create the service and wait for the Docker build and deploy to finish.
7. Copy the backend URL, for example `https://sitesnap-ai-api.onrender.com`.
8. Test `https://YOUR-RENDER-URL/api/health`. It should return JSON containing `"status":"ok"`.

If Render asks you to configure the service manually instead of using the Blueprint:
- New + → Web Service → connect the same repository
- Runtime: Docker
- Dockerfile path: `./docker/Dockerfile`
- Docker context: `.`
- Health check path: `/api/health`
- Plan: Free
- Environment variables: `CLIENT_ORIGIN` (temporary placeholder if needed), `STORAGE_PATH=/app/storage/jobs`, `MAX_PAGES=10`, `MAX_CONCURRENT_JOBS=1`, `NAVIGATION_TIMEOUT_MS=30000`

## 3. Deploy the frontend on Netlify

1. Sign in at https://app.netlify.com/.
2. Choose **Add new project → Import an existing project**.
3. Connect GitHub and choose `sitesnap-ai`.
4. Netlify reads `netlify.toml`. Confirm these settings:
   - Base directory: `client`
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Add an environment variable:
   - Key: `VITE_API_URL`
   - Value: `https://YOUR-RENDER-URL.onrender.com/api`
   Replace the example with your actual Render URL. Keep `/api` at the end.
6. Deploy the site and copy its public Netlify URL, e.g. `https://your-site-name.netlify.app`.

## 4. Connect the two services

1. Open your Render service → **Environment**.
2. Set `CLIENT_ORIGIN` to your exact Netlify site origin, e.g. `https://your-site-name.netlify.app` (no `/` at the end, no `/api`).
3. Save changes and let Render redeploy.
4. In Netlify → **Project configuration → Environment variables**, confirm `VITE_API_URL` is the Render URL ending in `/api`.
5. Trigger a new Netlify deploy so the Vite build picks up the environment variable.

## 5. Test the live app

1. Open the Netlify URL.
2. Scan a small public website that you own or have permission to test.
3. Use 3–5 pages initially and choose Desktop mode first.
4. Wait for the first Render wake-up (it may take around a minute).
5. Confirm screenshots appear and download the ZIP/PDF before the Render service goes idle.

## Troubleshooting

- **Frontend loads but says it cannot connect:** Check `VITE_API_URL` in Netlify; it must be the full Render URL plus `/api`. Redeploy Netlify after changing it.
- **CORS error:** `CLIENT_ORIGIN` in Render must exactly match the Netlify origin, including `https://`, with no trailing slash. Redeploy/restart the backend after changing it.
- **Render health check fails:** Open Render logs. Confirm Dockerfile path is `./docker/Dockerfile`, context is `.`, and the health check is `/api/health`.
- **Browser launch or memory error:** Reduce pages to 3–5, choose Desktop only, and try a simpler website. Free compute may not be enough for complex pages.
- **Job not found or exports disappeared:** The starter version keeps job metadata in memory and writes exports to temporary local storage. Render restarts/spin-downs can erase them. Run the scan again and download promptly.
- **Build fails with `npm ci` or lockfile error:** The deployment Dockerfile in this package uses `npm install --omit=dev` because the starter ZIP does not include a package lock.

## Deployment architecture

Browser → Netlify React UI → Render Express API → Playwright Chromium → screenshot/PDF/ZIP files.

This deployment package does not add persistent storage, authentication, a durable queue, or network-level egress controls. Those are required before turning this prototype into an unrestricted public service.
