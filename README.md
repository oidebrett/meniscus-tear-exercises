# Knee rehab

A mobile-first web app with a 12-week, four-phase exercise programme for a stable medial meniscus tear with a mild MCL sprain.

- **Today:** a daily check-in on pain, swelling and warning signs sets a full, easier or settle-down session.
- **Session player:** animated demonstration, set counter, rest and hold timers, and a link to a real video for each exercise.
- **Plan:** you move to the next phase by meeting goals, not only by waiting.
- **Progress:** pain chart, fortnightly knee tests, diary, and a summary to share with a physiotherapist.
- Works offline and can be added to the home screen.

> This is not medical advice. No physiotherapist has reviewed the programme. Show it to yours before you start.

## Privacy

This repository holds no personal data. Your name, MRI findings and progress are stored only in your browser. Don't commit backup files.

## Run and test

No build step and no dependencies.

    npm start     # http://localhost:8080
    npm test

## Put it on your phone

1. In GitHub, open **Settings > Pages** and deploy from a branch, using the root folder.
2. Open the address it gives you on your phone.
3. Choose **Add to Home Screen** in the browser menu.

## Where things are

| File | Contents |
| --- | --- |
| `js/data.js` | Exercises, doses, phases, goals, education and video links |
| `js/logic.js` | Daily adjustment, schedule and phase rules |
| `js/demo.js` | Animated demonstrations |
| `js/app.js` | Screens and session player |

To change a video, edit the `yt` ID for that exercise in `js/data.js`.

Font: Figtree, SIL Open Font License (`fonts/LICENSE`).
