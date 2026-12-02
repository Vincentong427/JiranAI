# JiranAI prototype

JiranAI filters official notices using the street or neighbourhood, district and optional postcode in your **Home address** settings. Local sources currently cover Muar district, Johor. Enter a street and neighbourhood separated by a comma when you have both. Matching uses area names from TNB's affected-area list and the council's headlines. Postcode-only results are grouped under **Possibly nearby**. Explicit district-wide notices apply across Muar. Nationwide NADMA notices appear for all readers.

Select **Add to Community announcements** to save an official notice with its source link. Newly saved outage notices retain their schedule, and nationwide test notices are labelled. The saved notices and home-area settings stay in the current browser. The board starts with two labelled fictional examples, and manually entered practice notices stay on the page until refresh.

## Run on your computer

Run these commands in PowerShell from the prototype directory.

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL Vite prints. The server checks the sources at startup and every 15 minutes. The dashboard reads the saved results every 30 seconds, with quicker checks during startup. Closing the browser leaves the checks running. The computer must stay awake, connected to the internet, and running the server. Press Ctrl+C to stop.

## Official sources

- [TNB Power Alert](https://www.tnb.com.my/residential/power-alert) supplies scheduled outage notices for Muar. JiranAI checks the next 14 days and shows the start time in Malaysia time, affected areas, and links to the original notices when available.
- [Majlis Perbandaran Muar](https://www.mpmuar.gov.my/pusat-media/berita-pengumuman) supplies news and announcements. JiranAI shows the date and links to the original post.

- [NADMA national updates](https://www.nadma.gov.my/bi/media-en/media-en) supplies public-safety notices marked as nationwide, including MySiren testing.

The feed retries transient request failures once. If a source is unavailable, JiranAI keeps its last successful results and displays the reason for the failed check. The cache is stored in `.jiranai-cache` and can be reused when restarting the server. Expired outage notices are dropped from the dashboard.

## Run the production service locally

Use Node.js 22.19 or newer. In PowerShell, start the production build from this directory.

```powershell
npm.cmd ci --include=dev
npm.cmd run build
npm.cmd start
```

Open http://localhost:4173. The production server serves the website, the live feed at `/api/official-updates` and a process health check at `/healthz`. Set `HOST=127.0.0.1` in the local environment to limit access to your own computer.

## Deploy as a Render Web Service

Create a **Web Service** from the GitHub repository. Use these settings in the Render dashboard.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root Directory | `prototype-v1` |
| Language | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/healthz` |
| Environment | `NODE_VERSION=24` |

Render supplies `PORT`. The server binds to `0.0.0.0` by default. The GitHub repository needs to contain this production entry point before Render can deploy it.

Set `JIRANAI_SOURCES` to the comma-separated list of approved sources for the public demo. The available values are `council`, `national` and `power`. Production defaults to `council,national`. Include `power` only after obtaining permission for public use of TNB content. Local development continues to use all three sources. An empty value disables all sources.

For continuous polling between visits, choose a service plan that stays awake. Render Free sleeps after 15 minutes without inbound traffic and loses its local cache on sleep or restart. For cache recovery on Render, attach a persistent disk to an eligible service and point `JIRANAI_CACHE_DIR` to the disk’s mount path. Run one instance to avoid duplicate polling.

After deployment, open the public URL on a phone using mobile data. Check that the homepage loads, save a Muar home area, verify that an approved source displays a sync time, and save a notice to Community announcements. Reopen it after a service restart and check the sync time or saved feed data. Keep the service available until judging ends on 14 December 2026 MYT, or through Finals Day if shortlisted.

[Render Web Services](https://render.com/docs/web-services) · [Render Free limitations](https://render.com/docs/free) · [Render persistent disks](https://render.com/docs/disks)

`server/officialMonitor.ts` shares the polling, cache and API between Vite development and the production Node server. `server/start.ts` starts the production service. `src/homeArea.ts` matches notices in the browser.
