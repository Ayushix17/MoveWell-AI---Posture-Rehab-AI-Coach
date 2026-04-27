# Posture & Rehab AI Coach

## Summary

Built a recruiter-ready computer vision product that uses a webcam and MediaPipe Pose to coach posture and rehab exercises in real time. The app now reads like a complete product: live coaching, session reporting, a shareable report page, and a cloud dashboard for saved reports.

## Highlights

- Real-time webcam pose tracking with MediaPipe Pose Landmarker
- Explainable posture scoring and rehab feedback
- Multiple coaching modes:
  - Desk posture
  - Neck reset
  - Shoulder rehab
  - Squat rehab
  - Bridge flow
- Results modal with score, reps, duration, and export options
- Shareable report pages with charting and trend analytics
- Cloud dashboard for saved reports and progress review
- Downloadable demo video for recruiter outreach

## What Changed

- Added a shared top navigation bar with links to Dashboard, Demo, and Report
- Added a cloud-hosted `/dashboard` page for saved session history
- Added a compact score trend chart to the dashboard
- Wired Clerk auth and optional Vercel Blob persistence into the report store
- Kept guest mode working with local browser storage as a fallback
- Added sign-in and sign-up pages for cloud sync
- Generated a polished demo MP4 and exposed it from the homepage and README

## Verification

- `npm run lint`
- `npm run build`

## Recruiter Talking Points

- This is not just a model demo; it is an end-to-end product flow.
- The app shows how to combine browser ML, UX feedback, persistence, and reporting.
- The scoring logic is explainable, which makes the experience easier to trust and demo live.
- The dashboard and share pages make the project feel production-oriented rather than experimental.

## Notes

- The live coaching experience runs client-side for low latency and privacy.
- Cloud sync is enabled when Clerk and `BLOB_READ_WRITE_TOKEN` are configured.
- Without cloud config, the project still works end to end in guest mode.

