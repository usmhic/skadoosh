# @skaddosh/mobile

The creator platform on Android and iOS, built with Expo. It calls the web app's tRPC API and
Better Auth, so it needs `apps/web` running (locally or deployed).

## Layout

| Path              | What it holds                                                                |
| ----------------- | ---------------------------------------------------------------------------- |
| `src/app.tsx`     | The root component: providers and navigation                                 |
| `src/screens/`    | One file per screen (Explore, Portfolio, Studio, Editor, Kudos, Travel, ...) |
| `src/navigation/` | The tab and stack navigators                                                 |
| `src/lib/`        | The tRPC client, auth client (cookie kept in secure storage), i18n and theme |
| `src/config/`     | Reads the `EXPO_PUBLIC_*` settings                                           |

## Run it

```bash
pnpm dev:mobile       # from the repository root; scan the QR code with Expo Go
```

On a physical phone, set `EXPO_PUBLIC_API_URL` in the root `.env` to your computer's LAN address
(an Android emulator can use `http://10.0.2.2:3000`). Store builds and releases are in
[docs/mobile-delivery.md](../../docs/mobile-delivery.md).
