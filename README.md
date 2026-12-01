# iStreak

An offline-first, mobile-first Progressive Web App (PWA) for personal multi-habit streak tracking with **adaptive goals**, **12-week calendar heatmaps**, **levels & achievements**, and **AI-generated weekly insights**. Designed specifically to feel like a native iOS app on iPhone (Safari → Add to Home Screen).

> **Live App:** `[Add your Vercel URL here]`

---

## Features

- **Offline-First Storage**: Uses IndexedDB via **Dexie.js** with `navigator.storage.persist()`, plus full **JSON Export & Import** backups in Settings.
- **iOS PWA Experience**: Standalone display mode, `viewport-fit=cover` with `env(safe-area-inset-*)` for Dynamic Island and home bar, custom vector branding, and zero-emoji vector iconography.
- **Adaptive Goal Engine**:
  - Automatically ramps goals **up** when you hit your target `Hits` times within `Win` days, or eases them **down** when you miss `Ease` times (with a `Win`-day cooldown and one-tap **Undo**).
  - **Minimum-to-Keep-Streak**: Partial effort (`minimum_hit`) keeps your streak alive in amber without triggering a ramp-down.
  - **Day Cutoff Hour**: Default `4:00 AM` so late-night logs (e.g., 1:00 AM) still count toward yesterday.
- **Streak Freezes**: Earn 1 freeze per 7 consecutive streak days (max 2 stored); missed days auto-consume a freeze if available.
- **Calisthenics 5-Subtask Preset**: Track **Pushups**, **Pullups**, **Situps**, **Ab Workout** (daily rotating variants: *Bicycle Crunches*, *Leg Raises*, *Hollow Hold*), and **Planks** under one daily habit, each with its own `Goal`, `Step`, `Hits`, `Ease`, and `Win` rules.
- **Levels & Achievements**: Earn XP from goal hits, streaks, and 8 unlockable vector badges.
- **Heatmaps & Analytics**: Per-habit 12-week CSS grid heatmaps, Recharts value-vs-goal line charts, and an **Overview** tab with combined heatmaps and weekly/monthly consistency bars.
- **AI Weekly Insights (`/api/insights`)**: Sends anonymized 30-day summaries (never raw logs or notes) to a Vercel serverless function powered by **Gemini** (`gemini-2.5-flash`) and caches the latest report locally.

---

## Tech Stack

- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS v4
- **Data & Offline**: Dexie.js (IndexedDB) + `vite-plugin-pwa` (Workbox)
- **Dates & Charts**: `date-fns` + Recharts + Lucide React
- **AI Backend**: Vercel Serverless Function ([api/insights.ts](api/insights.ts)) + Gemini API
- **Testing**: Vitest

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Run unit tests (pure domain logic in src/logic/)
npm test

# 3. Start dev server
npm run dev

# 4. Build production PWA & preview on local network
npm run build
npx vite preview --host 0.0.0.0 --port 4173
```

---

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in **Vercel** (framework preset: **Vite**).
3. Add the environment variable in Vercel Project Settings:
   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   ```
   *(See [.env.example](.env.example). Never expose `GEMINI_API_KEY` in client code.)*
4. Deploy. Once live, open the HTTPS URL in **Safari on iPhone** → **Share** → **Add to Home Screen**.

---

## iPhone Daily Reminders (iOS Shortcuts)

iOS Safari web push is deferred to a future phase. You can set up native daily reminders in 30 seconds:
1. Open the Apple **Shortcuts** app → **Automation** → **+** → **Time of Day**.
2. Set your check-in time (e.g., `9:00 PM`) and repeat **Daily**.
3. Add an **Open URLs** (or **Show Notification**) action pointing to your deployed iStreak URL.

---

## Project Structure

```text
├── api/
│   └── insights.ts          # Vercel serverless endpoint (Gemini API)
├── public/icons/            # iStreak SVG & PNG icons (180, 192, 512, maskable)
└── src/
    ├── components/          # VectorIcons, ProgressRing, HabitHeatmap, sheets
    ├── db/                  # Dexie schema, presets, JSON backup/restore
    ├── logic/               # Pure, unit-tested domain logic + __tests__/
    ├── screens/             # Today, HabitDetail, Overview, Insights, Settings
    └── types/               # TypeScript interfaces
```
