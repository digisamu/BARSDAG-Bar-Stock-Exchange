# BARSDAG frontend

The web pages: the **price board** for the TV (`index.html`, served at `/`) and the **staff app** (`staff.html`,
served at `/staff`). React + TypeScript, built with Vite.

You do not have to build this folder by hand: the backend's Maven build (`BARSDAG-Java`) installs its own Node.js
here, builds the pages into `dist/` and packs them into `barsdag.jar`.

## Working on the pages

Start the backend first (in `BARSDAG-Java`: `.\mvnw.cmd spring-boot:run`), then here:

```powershell
npm install          # once
npm run dev          # http://localhost:5173/ (board) and /staff.html, API calls go to :8080
```

No Node.js installed? After one Maven build, use the copy in `node\` (`$env:PATH = "$PWD\node;$env:PATH"`).

| Command | What it does |
|---------|--------------|
| `npm run dev` | Dev server with instant reload |
| `npm run typecheck` | Type-check only |
| `npm run build` | Type-check and build into `dist/` |

## Where things are

```
src
├── board/      the price board: layout, polling the market, dark theme
├── staff/      the staff app: shell and routes (App.tsx), pages/, components/, light theme
├── charts/     SVG charts used by both: price chart, sparkline, columns, bar list
└── shared/     API client, types, formatting, hooks
```

More in the [development guide](../docs/development.md#frontend).
