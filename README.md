# Posture & Rehab AI Coach

A recruiter-friendly Next.js project that uses the webcam and MediaPipe Pose to track posture, guide rehab exercises, and correct movement in real time.

## What it does

- Streams webcam video in the browser
- Detects pose landmarks with MediaPipe Pose Landmarker
- Draws a live skeleton overlay on top of the camera feed
- Scores posture and rehab form with explainable rules
- Supports multiple training modes:
  - Desk posture
  - Neck reset
  - Shoulder rehab
  - Squat rehab
  - Bridge flow

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS v4
- MediaPipe Tasks Vision

## Run It

```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Production Check

```bash
npm run build
npm run lint
```

## Deploy On Vercel

1. Push the repo to GitHub.
2. Import it into Vercel.
3. Keep the default Next.js build settings.
4. Add Clerk and Blob environment variables if you want cloud auth and persistent report sync.

Useful Vercel notes:

- Webcam access works on `localhost` and HTTPS deployments.
- Session history and reports persist in browser storage for the current browser profile.
- The app fetches the MediaPipe pose model from hosted assets, so the first load needs network access.
- Cloud sync uses Clerk for auth and Vercel Blob when `BLOB_READ_WRITE_TOKEN` is available.
- If you skip the env vars, the app still works in guest mode with local browser storage.

## Demo Video

- Download the generated demo video here: [`public/demo/posture-rehab-ai-coach-demo.mp4`](C:/Users/KIIT/Documents/Codex/2026-04-27/help-me-build-this-project-as/public/demo/posture-rehab-ai-coach-demo.mp4)
- Rebuild it with:

```bash
npm run demo:video
```

## API And Persistence

- `POST /api/reports` saves a session report to the local server store.
- `GET /api/reports` lists saved reports.
- `GET /api/reports/:id` loads a saved report for the share page.
- Reports sync with a simple demo auth header, so the backend path is visible without extra setup.

## Notes

- The webcam demo runs client-side only.
- Camera access requires a secure origin or localhost.
- The model is loaded from MediaPipe's hosted assets, so the first run needs network access.
