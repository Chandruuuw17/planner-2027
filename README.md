# Planner 2027

A personal planner for Android and iPhone. All data stays on the phone.

## Run it on your phone

1. Install Node.js 22 on your computer and **Expo Go** on your phone.
2. In this folder run `npm install`, then `npm start`.
3. Scan the code with the phone (Android: inside Expo Go; iPhone: the Camera app). Phone and computer must be on the same Wi-Fi.

`npm run web` opens a browser preview without reminders.

## Your name

Type it in Settings, or put `EXPO_PUBLIC_OWNER_NAME=YourName` in a file called `.env.local` before starting. That file is not uploaded to GitHub.

## Count walks automatically

Expo Go cannot read Apple Health or Health Connect. That needs a test build of the app, made in Expo's cloud with a free Expo account:

1. `npx eas-cli@latest login`
2. Android: `npx eas-cli@latest build --platform android --profile preview`, then open the link it gives on the phone and install the app.
3. iPhone: `npx eas-cli@latest build --platform ios --profile preview`. This needs a paid Apple developer account.
4. In the app open Fitness and tap Connect.

`com.planner2027.app` in `app.json` is the app's permanent ID. Change it before the first store release if you want your own.

## Checks

`npm test` runs the planning logic tests. `npm run typecheck` checks the code.

## Where things are

- `src/theme.ts`, `src/components/ui.tsx`: the one design shared by all five columns
- `src/lib/`: dates, planning, fitness and learning rules, reminders, and the health readers for each phone
- `src/store.tsx`: saving on the phone
- `src/lib/fileStore.ts`: the stored files; `assets/viewer.html` shows PDFs and photos on Android (`npm run build:viewer` rebuilds it)
- `src/lib/backup.ts`, `src/lib/zip.ts`: the backup file
- `src/app/`: the screens; the five columns are in `(tabs)`

## Built so far

- Shared design, navigation and storage
- Planner: calendar, projects, to-do and reminders
- Fitness: walking distance, daily goal, workout log and fitness tasks
- Learning Schedule: subjects, study sessions, timer, weekly target and web links
- File Management: folders, search, photos and documents, preview, 30-day bin, and files attached to tasks, projects and subjects
- My Records: today's figures, streaks, project progress, and charts by day, week, month and year
- Settings (the gear in My Records): backup, restore and app lock

All of version 1 is written. It still has to be checked on a real Android phone and a real iPhone.

## Check on a real phone

- A reminder arrives while the app is closed
- Adding a file, a photo and a camera picture; opening a PDF, a photo, a Word and an Excel file
- Making a backup, saving it elsewhere, deleting the app, installing it again and restoring
- App lock on opening the app and after a minute away (Face ID needs a test build, not Expo Go)
- Walking distance from Apple Health or Health Connect (needs a test build)
