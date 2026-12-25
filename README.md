# @gravitydock/cli

Unified CLI for scaffolding, developing, building, validating, and submitting Gravity Dock extensions:

- **Packages (`.gdpkg`)**
- **Space Themes (`.gdtheme`)**
- **Snippet Packs (`.gdsnip`)**
- **Stamp Packs (`.gdstamps`)**

## Installation

```bash
npm install --save-dev @gravitydock/cli
```

Or scaffold a new project directly:

```bash
npx create-gravitydock
```

## Commands

| Command | Description |
| --- | --- |
| `gd create [type]` | Interactive scaffold wizard (`package`, `theme`, `snippets`, `stamps`). |
| `gd dev` | Watch source files, rebuild, and sync directly into Gravity Dock's `userData/` directory. Click **Reload** in Settings / Space Theme Manager to apply changes. |
| `gd build` | Auto-detect project type and build a deterministic `.gdpkg` / `.gdtheme` / `.gdsnip` / `.gdstamps` archive with SHA-256 output. |
| `gd validate [--strict]` | Run JSON Schema, SVG/Space Theme CSS sanitization, regex, zip-slip, and `window.gravityDock.*` permission scans. |
| `gd submit` | Validate strictly, compute SHA-256 and commit metadata, generate `<id>.registry.json` (for packages), and print a pre-filled `Gravity-Dock-Community` submission URL. |
