<p align="center">
  <img src="assets/readme/hero.svg" alt="iStreak — Offline-first iOS PWA habit streak tracker with adaptive goals, heatmaps, and Gemini insights" width="100%" />
</p>

<p align="center">
  <strong>Offline-first iOS PWA habit streak tracker with adaptive goals, streak revival, 12-week heatmaps, and Gemini weekly insights.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
  <a href="https://istreak.vercel.app/"><img src="https://img.shields.io/badge/Live%20App-Vercel-000000?logo=vercel" alt="Live App on Vercel" /></a>
  <img src="https://img.shields.io/github/last-commit/aswinkj2006/istreak" alt="Last Commit" />
</p>

---

## Overview

**iStreak** is a mobile-first Progressive Web App built to feel like a native iOS app when added to an iPhone Home Screen. All habit logs, adaptive goal history, streak freezes, and backups live locally in IndexedDB via **Dexie.js**, while an optional Vercel serverless endpoint (`/api/insights`) generates weekly coaching from anonymized 30-day summaries using the Gemini API.

> **Live App:** [istreak.vercel.app](https://istreak.vercel.app/)

## Screenshots / Preview

<!-- TODO: add real iPhone PWA screenshots (Streaks, Log, Overview, Insights tabs) -->

## Features

- **Offline-First Storage & Backups**: Persists habits, logs, freeze/revive history, skip notes, and goal changes in IndexedDB (`Dexie.js`) with `navigator.storage.persist()` and full JSON export/import in Settings.
- **Streaks & Log Split**: Dedicated **Streaks** and **Log** tabs alongside **Overview**, **Insights**, and **Settings**, with quick logging, effort/skip notes, and milestone banners (7, 30, 60, 100 days).
- **Adaptive Goal Engine**: Automatically ramps goals up when you hit targets `Hits` times within `Win` days, eases down after `Ease` misses (with cooldown and one-tap Undo), and supports **minimum-to-keep-streak** (`minimum_hit`) partial credit.
- **Streak Freezes & Streak Revival**: Earn 1 freeze per 7 consecutive streak days (max 2 stored) with automatic rollover consumption, plus **Streak Revival** recovery challenges when a prior streak breaks.
- **Day Cutoff Hour**: Defaults to `4:00 AM` so late-night check-ins still count toward the previous day.
- **Calisthenics 5-Subtask Preset**: Track Pushups, Pullups, Situps, rotating Ab Workouts (*Bicycle Crunches*, *Leg Raises*, *Hollow Hold*), and Planks under one habit with independent rules.
- **12-Week Heatmaps & Overview Analytics**: Per-habit 12-week CSS grid heatmaps, Recharts value-vs-goal charts, and combined weekly/monthly consistency views.
- **AI Weekly Insights (`/api/insights`)**: Sends anonymized 30-day summaries (never raw logs or notes) to a rate-limited Vercel serverless function using Gemini (`gemini-3.8-flash` with fallback chain).
- **Verified Domain Logic**: 36 unit tests across 10 test suites covering streaks, rollover, adaptive goals, revival, cycles, gamification, and analytics.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4 |
| Offline & PWA | Dexie.js (IndexedDB), `vite-plugin-pwa` (Workbox) |
| Visualization & Icons | Recharts, Lucide React, `date-fns`, custom vector icons |
| AI Backend | Vercel Serverless Function ([`api/insights.ts`](api/insights.ts)), Gemini API |
| Testing | Vitest (36 unit tests in `src/logic/__tests__/`) |

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Optional for AI Insights: a Google Gemini API key

### Installation & Local Run

```bash
# 1. Clone the repository
git clone https://github.com/aswinkj2006/istreak.git
cd istreak

# 2. Install dependencies
npm install

# 3. Run unit tests
npm test

# 4. Start the development server
npm run dev

# 5. Build production PWA & preview on your local network
npm run build
npx vite preview --host 0.0.0.0 --port 4173
```

### Deploying to Vercel

1. Import the repository in **Vercel** with the **Vite** framework preset.
2. Add `GEMINI_API_KEY` in Vercel Project Settings (see [`.env.example`](.env.example); never expose it in client code).
3. Deploy, then open the HTTPS URL in **Safari on iPhone** → **Share** → **Add to Home Screen**.

## Usage

- **iPhone Daily Reminders (iOS Shortcuts):** Open Apple **Shortcuts** → **Automation** → **+** → **Time of Day** → set your check-in time (e.g. `9:00 PM`) → add **Open URLs** pointing to your deployed iStreak URL.

## Project Structure

```text
├── api/
│   └── insights.ts          # Rate-limited Vercel serverless endpoint (Gemini API)
├── assets/readme/           # README visual assets
├── public/icons/            # iStreak SVG & PNG PWA icons (180, 192, 512, maskable)
└── src/
    ├── components/          # VectorIcons, ProgressRing, HabitHeatmap, sheets
    ├── db/                  # Dexie schema, presets, JSON backup/restore
    ├── logic/               # Pure domain logic + __tests__/ (10 Vitest suites)
    ├── screens/             # Streaks, Log, Overview, Insights, Settings, HabitDetail
    └── types/               # TypeScript interfaces
```

## Contributing

Issues and pull requests are welcome. Please keep domain logic pure under `src/logic/` and add Vitest coverage for behavior changes.

## License

This project is licensed under the [MIT License](LICENSE).

## Author

**Aswin K J** — [@aswinkj2006](https://github.com/aswinkj2006)
