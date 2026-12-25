# __NAME__

A Gravity Dock package created with `@gravitydock/cli`.

## Development

```bash
npm install
npm run dev
```

Click **Reload** in Gravity Dock Settings → Packages after changes sync.

## Build & Validate

```bash
npm run build
npm run validate
```

## Releasing

Tag and publish a GitHub Release (e.g. `v1.0.0`). `.github/workflows/release.yml` automatically builds, validates, hashes, and uploads `<id>.gdpkg` + `.sha256` to the release.

To automatically open an update PR on `Gravity-Dock-Community` when you publish a release, add a fine-grained GitHub token secret named `COMMUNITY_ISSUE_TOKEN` scoped strictly to `issues: write` on `williamroque/Gravity-Dock-Community`. Without it, run `npx gravity submit` locally after pushing your release.
