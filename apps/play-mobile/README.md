# skadoosh phone app

The games on Android and iOS. The app is a small native shell around the same web games the
server hosts, so a new game reaches phones the moment the server updates, with no store release.
What the shell adds is sign-in done properly on a phone:

- **Guests** play at once, as on the web. The page makes the guest and hands the app its token,
  which the app keeps in the phone's secure storage.
- **Google and Apple** open in the system browser (Google doesn't allow sign-in inside an app's
  web view) and come back through the `skadoosh://` link. The app then hands the server the guest
  token, so the guest's name, runs and rank move to the account, and loads the games signed in.
- The page and the app talk through `window.__SKADOOSH_APP__` and `postMessage`
  (`src/bridge.ts`, and `apps/play/src/lib/app-shell.ts` on the page's side). Inside the app the
  page sends the token with each request and never uses cookies.

## Settings

Build-time settings are in `.env.example`. The one that matters is `EXPO_PUBLIC_PLAY_URL`, the
server's `PUBLIC_URL`. The server needs `APP_SCHEME` to match `EXPO_PUBLIC_APP_SCHEME`
(both `skadoosh` by default).

## Run it

```bash
cp .env.example .env            # set EXPO_PUBLIC_PLAY_URL
pnpm --filter @skaddosh/play-mobile android   # needs the Android SDK; or `dev` with a dev build
```

On the Android emulator, a server on your computer is `http://10.0.2.2:8080`.

## Google Play

`.github/workflows/play-android.yml` builds a signed App Bundle and uploads it to the internal
testing track on every push to `main` that touches this app, and on demand. It runs
`expo prebuild` and then the lanes in `fastlane/Fastfile`. The workflow's header lists the
secrets and variables it reads. Google only accepts uploads from CI after the first App Bundle
for the package has been uploaded by hand in Play Console; the workflow keeps each build as an
artifact for that.
