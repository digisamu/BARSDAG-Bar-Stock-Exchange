# Development

How the code is organised and how to work on it.

- [Overview](#overview)
- [Repository layout](#repository-layout)
- [Building and running](#building-and-running)
- [Backend](#backend)
- [Frontend](#frontend)
- [Tests](#tests)
- [Database changes](#database-changes)
- [Recipes](#recipes)

## Overview

BARSDAG is one Spring Boot application that serves both the REST API and the web pages. The pages are a React app
that is built ahead of time and packed into the same jar, so a venue runs a single file with Java and nothing else.

```mermaid
flowchart LR
    subgraph Browsers
        TV["Price board<br/>(TV, guests' phones)"]
        Staff["Staff app<br/>(tablets, phones, PC)"]
    end
    subgraph Jar["barsdag.jar (Spring Boot)"]
        Pages["Built pages<br/>static/"]
        API["REST API<br/>/api/**"]
        Jobs["Scheduled jobs<br/>price drift · day close"]
    end
    DB[("H2 file database<br/>data/barsdag.mv.db<br/>(or PostgreSQL)")]

    TV -- "GET /api/market every 3 s" --> API
    Staff -- "JWT bearer token" --> API
    TV & Staff -. "HTML, JS, CSS" .-> Pages
    API --> DB
    Jobs --> DB
```

| Part | Technology |
|------|------------|
| Backend | Java 21, Spring Boot 4 (Web MVC, Data JPA, Security, Validation, Actuator), Flyway |
| Logins | Local accounts, BCrypt passwords, JWTs signed with a key kept in the data folder (jjwt) |
| Database | Embedded H2 in a file by default, PostgreSQL optional |
| Frontend | React 19, TypeScript, Vite; charts are hand-written SVG; no other dependencies |
| Build | Maven (wrapper included), which also builds the frontend with its own Node.js |

## Repository layout

```
.
├── README.md                 the project's front page
├── docs/                     all documentation (this folder)
├── BARSDAG-Java/             backend: Spring Boot app, Maven build, makes barsdag.jar
│   ├── pom.xml
│   ├── mvnw, mvnw.cmd        Maven wrapper: no Maven install needed
│   └── src/
│       ├── main/java/org/digitalducks/barsdag/   the code, one package per feature (below)
│       ├── main/resources/
│       │   ├── application.properties            every setting with its default and a comment
│       │   ├── application-postgres.properties   the "postgres" profile
│       │   └── db/migration/                     Flyway migrations V1__, V2__ ...
│       └── test/java/...                         unit and end-to-end tests
└── BARSDAG-Frontend/         web pages: React + TypeScript, built with Vite
    ├── index.html            entry of the price board  (served at /)
    ├── staff.html            entry of the staff app    (served at /staff)
    ├── public/               files copied as they are (favicon)
    └── src/
        ├── board/            the price board
        ├── staff/            the staff app: shell, pages, UI components
        ├── charts/           SVG charts shared by both
        └── shared/           API client, types, formatting, hooks
```

## Building and running

You need a JDK 21 or newer. Maven and Node.js are downloaded by the build itself.

| Task | Command (in `BARSDAG-Java`) |
|------|-----------------------------|
| Build the jar (with the pages) | `.\mvnw.cmd package` → `target\barsdag.jar` |
| Same, without running the tests | `.\mvnw.cmd package -DskipTests` |
| Run all tests | `.\mvnw.cmd test` |
| Run from source | `.\mvnw.cmd spring-boot:run` |
| Skip the frontend build (Java-only change) | add `-Dskip.installnodenpm -Dskip.npm` |

On Linux and macOS use `./mvnw` instead of `.\mvnw.cmd`.

**How the pages get into the jar.** The `frontend-maven-plugin` in `pom.xml` installs Node.js into
`BARSDAG-Frontend/node`, runs `npm ci` and `npm run build` there, which type-checks and writes the finished pages
to `BARSDAG-Frontend/dist`. Maven then copies `dist` into the jar's `static/` folder, where Spring Boot serves it.
With the skip flags, the jar gets whatever is in `dist` already.

### Working on the pages

Run the backend and the Vite dev server side by side. The dev server reloads the page on every save and forwards
API calls to the backend.

```powershell
# terminal 1, in BARSDAG-Java
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--barsdag.seed-demo-drinks=true"

# terminal 2, in BARSDAG-Frontend (needs Node.js, or put BARSDAG-Frontend\node on the PATH)
npm install
npm run dev
```

Then open <http://localhost:5173/> (board) and <http://localhost:5173/staff.html> (staff app).

| Command (in `BARSDAG-Frontend`) | What it does |
|---------------------------------|--------------|
| `npm run dev` | Dev server on port 5173 with instant reload |
| `npm run typecheck` | Type-check without building |
| `npm run build` | Type-check and build into `dist/` |

## Backend

### Packages

Each package is one feature: its entities, repositories, services, controllers and request/response records.

| Package | What it does |
|---------|--------------|
| `config` | Settings (`BarsdagProperties`), security rules (`SecurityConfig`), page routes (`WebConfig`), the data folder, first-start setup (`StartupData`), `GET /api/settings` |
| `security` | Login tokens (`JwtService`), the filter that reads them, the wrong-password limit (`LoginThrottle`) |
| `user` | Staff accounts, logging in, changing passwords (`/api/auth`, `/api/users`) |
| `drink` | The menu: drinks, adding, editing, archiving (`/api/drinks`) |
| `market` | How prices move (`PricingEngine`), the 10-minute adjustment (`IntervalAdjustment`, `MarketScheduler`), price history (`PriceHistory`, `PriceTick`), the board's data (`/api/market`) |
| `day` | Closing the business day by hand or automatically (`DayCloseService`, `DayCloseScheduler`) and remembering when it happened (`MarketState`) |
| `order` | Placing and voiding orders, the sale lines, the daily report (`/api/orders`, `/api/sales/summary`) |
| `backup` | Database backups (`/api/backups`) |
| `common` | Error responses (`ApiException`, `ApiExceptionHandler`) and the business-day clock (`BusinessDay`) |

### How the main things work

**Placing an order** (`OrderService.place`): locks every active drink (`DrinkRepository.lockActive`, a pessimistic
write lock), so concurrent tills are applied one at a time. For each line it records the sale at the current price
and lets `PricingEngine.applySale` move the market. After saving, `PriceHistory.recordChanges` writes a `PriceTick`
for every drink whose price changed. All of it is one transaction.

**The board** polls `GET /api/market?after=<lastTickId>` every 3 seconds. `MarketService` returns today's prices
with open, low, high and units sold, plus only the price ticks newer than the given id. The session starts at the
start of the business day or at the last day close, whichever is later.

**Closing the day** (`DayCloseService`): saves closing prices, resets prices to base, records the close in
`MarketState` (a single row that also prevents two closes running at once), and publishes a `DayClosedEvent`
after commit, on which `BackupService` makes a backup. `DayCloseScheduler` closes the previous day at startup and
every 5 minutes if it is due.

**Business day**: `BusinessDay` turns the clock into a business date (with the start hour, default 06:00). Order
numbers and reports use the business date. Every class gets the time from the injected `Clock`, so tests can move
time (`MovableClock`).

### Conventions

- Requests and responses are Java records with Bean Validation annotations; entities never leave the services.
- Services are `@Transactional`; read-only methods say so.
- Errors are thrown as `ApiException` (`badRequest`, `notFound`, `conflict`, ...) and returned as RFC 9457
  problem details (`title`, `status`, `detail`), which the pages show as they are.
- Money is `BigDecimal` with 2 decimals (`PricingEngine.money`), never `double`.
- Every setting is in `BarsdagProperties` (validated at startup) with its default and a comment in
  `application.properties`.
- Comments explain why, in plain language. Log lines that matter in a venue (logins, orders, voids, day closes,
  backups) are `INFO`.

## Frontend

Two small apps share one code base and one build (`vite.config.ts` has two entry points).

| Folder | What it is |
|--------|------------|
| `src/board/` | `Board.tsx` lays out the tiles, the featured chart and the ticker. `useMarket.ts` polls `/api/market`, keeps each drink's price history and decides where the charts start. Dark theme in `board.css`. |
| `src/staff/` | `App.tsx` is the shell: login gate, side menu and hash routes (`#/till`, `#/orders` ...; admin pages are marked `adminOnly`). `context.tsx` holds the user, settings and notifications, and `useAction` for a change that reports back and reloads the page's data. `pages/` has one file per page, `components/ui.tsx` the buttons, dialogs and form fields. Light theme in `staff.css`. |
| `src/charts/` | `PriceChart` (step line with crosshair), `Sparkline`, `ColumnChart`, `BarList`, plus scales and ticks in `scale.ts`. Plain SVG, no chart library. |
| `src/shared/` | `api.ts` (fetch wrapper, login token in `localStorage`), `types.ts` (mirrors the API records), `format.ts` (money, percentages, dates), `hooks.ts` (`useInterval` pauses in hidden tabs, `useSize`). |

Conventions:

- No router or state library: hash routes and React state are enough for this size.
- Colours come from CSS variables at the top of `board.css` and `staff.css`. Up and down on the board are
  teal (`--up`) and orange (`--down`), chosen to stay distinguishable for colour-blind viewers, and always come with
  ▲/▼ and a signed percentage.
- Numbers follow the browser's language; day and month names are English like the rest of the interface.
- Touch targets are at least 44 px; the staff app works from 375 px wide (phones) up.

## Tests

`.\mvnw.cmd test` runs:

| Test | What it covers |
|------|----------------|
| `market/PricingEngineTest` | The pricing rules: sale steps, every unit counting, floor and ceiling, the 10-minute drift, closing prices |
| `market/MarketTest` | Price history, the board's open/low/high/change, incremental ticks, sales per hour, a new session after a close |
| `day/DayCloseTest` | The automatic close at the start hour, a manual close (with and without later sales), catching up after downtime |
| `security/JwtServiceTest`, `LoginThrottleTest` | Logins surviving restarts, expiry, the wrong-password limit per account and device |
| `backup/BackupTest` | A backup when the day closes, keeping only the newest |
| `config/DataDirEnvironmentPostProcessorTest` | Relative data folders |
| `ApiFlowTest` | End to end over HTTP: a whole shift (menu, staff accounts, orders, voids, report, archive, backups), roles, validation, the last admin, CORS, health check, no public sign-up |

Tests that need time to pass use `support/MovableClock`. Spring tests use their own temporary database, never the
`data` folder.

## Database changes

The schema is created and upgraded by Flyway from `src/main/resources/db/migration`. Hibernate only validates it
(`ddl-auto=validate`), so a mismatch fails at startup instead of silently changing data.

1. Add a new file with the next number: `V3__what_changed.sql`.
2. Write SQL that runs on both H2 and PostgreSQL (`generated by default as identity`, `numeric(10, 2)`,
   `timestamp(6)`).
3. Update the entity, run the tests.

Never edit a migration that has been released: Flyway refuses to start when a used migration's checksum changed.

## Recipes

**A new API endpoint.** Add the method to the feature's controller and service; put request and response records
next to them. Decide who may call it in `SecurityConfig` (public, `STAFF`, `ADMIN`); anything under `/api/**`
that is not listed requires a login. Add a case to `ApiFlowTest` and document it in [api.md](api.md).

**A new setting.** Add it to the matching record in `BarsdagProperties` with a `@DefaultValue` and validation, add
the line with a comment to `application.properties`, and list it in [configuration.md](configuration.md).

**A new staff page.** Create `src/staff/pages/MyPage.tsx`, add it to `ROUTES` in `src/staff/App.tsx` (with
`adminOnly` if needed), and add its types to `src/shared/types.ts`.

**A release.** Run `.\mvnw.cmd clean package`, test the jar on a copy of a venue's data folder, and hand out
`target/barsdag.jar`. Raise `<version>` in `pom.xml` and `package.json` together.
