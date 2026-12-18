# Package Naming

This repository follows the shared usmhic package-naming policy in `STANDARDS.md`.
Names below are public identifiers and should be treated as compatibility surfaces.

## Existing names

| Surface | Public name | Rule |
| --- | --- | --- |
| Repository | `skadoosh` | GitHub repository name; lowercase |
| Product | `skaddosh` | Intentional product spelling for package identifiers |
| Games app brand | `skadoosh` | What players see in the games gallery: titles, wordmark, PWA manifest, desktop and mobile app names, Docker image tag `skadoosh-play` |
| Workspace packages | `@skaddosh/<name>` | Product-owned npm scope |
| Web application | `@skaddosh/web` | Workspace package name |
| Mobile application | `@skaddosh/mobile` | Workspace package name |
| Games gallery | `@skaddosh/play`, `@skaddosh/nova`, `@skaddosh/pulsar`, `@skaddosh/orbit`, `@skaddosh/constellation`, `@skaddosh/wormhole`, `@skaddosh/sound`, `@skaddosh/brain`, `@skaddosh/moonbase`, `@skaddosh/frames`, `@skaddosh/play-core` | Workspace package names |
| Games app identifier | `com.osascloud.skadoosh.play` | Tauri bundle identifier for desktop and mobile |
| API/auth/data packages | `@skaddosh/api`, `@skaddosh/auth`, `@skaddosh/db` | Product-owned workspace packages |
| Android package | `com.osascloud.skadoosh` | Reverse-domain, lowercase identifier |

## Rules for new code

- All workspace packages use the `@skaddosh/*` scope and a short lowercase name.
- Keep package names aligned with their directory and responsibility.
- Use `skadoosh` for repository URLs and `skaddosh` for product/package identifiers.
- The games gallery (`apps/play`) shows the brand as `skadoosh` everywhere a player sees it. Its npm scope (`@skaddosh/*`) and browser storage keys (`skaddosh.play.*`) keep the old spelling: the scope is shared with the platform packages, and renaming the keys would wipe saved progress without a migration.
- Do not introduce a second npm scope or silently correct the established spelling.
- Do not rename a package or Android identifier without a migration plan and release-note entry.
