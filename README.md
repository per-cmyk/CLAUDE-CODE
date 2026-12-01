# Swarm Desk apps

Swarm Desk as a double-clickable desktop app (Electron) and a phone app (Capacitor).

Both are thin shells around the live desk at the URL in `app.config.json` /
`capacitor.config.json`. The desk's data, the Ask tab and the live heatmap all
come from Claude at runtime, so the apps sign in to Claude once and then show
the same live page the browser does. No desk data is stored in this repository
or inside the binaries.

## Get the apps

Every push runs **Actions → Build apps**. Open the latest run and download:

| Artifact | Contains | First launch |
| --- | --- | --- |
| `SwarmDesk-macOS` | `Swarm Desk-…-universal.dmg` | Unsigned: right-click the app → Open, or System Settings → Privacy & Security → Open Anyway |
| `SwarmDesk-Windows` | `Swarm Desk Setup ….exe` | Unsigned: SmartScreen → More info → Run anyway |
| `SwarmDesk-Android` | `app-debug.apk` | Allow installs from your browser/files app |

iOS cannot be handed out as a file: Apple requires a signed build from Xcode
with an Apple Developer account (below). CI only checks that it compiles.

## Run and build locally

```bash
npm install
```

```bash
npm start
```

```bash
npm run dist:mac
```

```bash
npm run dist:win
```

Phone projects are generated, not committed:

```bash
npm run phone:ios && npm run phone:icons -- --ios && npx cap open ios
```

```bash
npm run phone:android && npm run phone:icons -- --android && npx cap open android
```

In Xcode, pick your team under Signing & Capabilities, then Run on a device or
Product → Archive for TestFlight.

## Notes

- Desktop: source links open in your default browser; sign-in popups stay in
  the app. **Desk → Sign Out and Clear Data** resets the session.
- Phone: Google blocks its sign-in inside embedded web views, so sign in to
  Claude with email on the phone apps.
- To point the apps at a different page, change the URL in `app.config.json`,
  `capacitor.config.json` and `www/index.html`.
