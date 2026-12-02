# JiranAI prototype

JiranAI filters official notices using the street or neighbourhood, district and optional postcode in your **Home address** settings. Local sources currently cover Muar district, Johor. Matching uses area names from TNB's affected-area list and the council's headlines. Explicit district-wide notices apply across Muar. Nationwide NADMA notices appear for all readers.

Select **Add to Community announcements** to save an official notice with its source link. The saved notices and home-area settings stay in the current browser. The board starts with two labelled fictional examples, and manually entered practice notices stay on the page until refresh.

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

If a source is temporarily unavailable, JiranAI shows the last successful results with a sync status. The cache is stored in `.jiranai-cache` and can be reused when restarting the server. Expired outage notices are dropped from the dashboard.

The site needs a running Node server for source checks. Someone opening a copy of the static build alone will see the official links and an unavailable status. The local preview server can also run the checks.

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd run preview
```

`server/muarSources.ts` and `server/nadmaSource.ts` read the public listings. `server/officialUpdatesPlugin.ts` schedules checks and provides a same-origin API. `src/homeArea.ts` matches notices in the browser, and `src/OfficialUpdates.tsx` displays the results.
