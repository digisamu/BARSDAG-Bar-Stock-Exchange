# Configuration

BARSDAG works without any configuration. This page lists everything you can change, and how.

- [Where settings go](#where-settings-go)
- [Your venue](#your-venue)
- [Business day](#business-day)
- [First admin account](#first-admin-account)
- [Logins](#logins)
- [Data, backups and logs](#data-backups-and-logs)
- [Pricing](#pricing)
- [Network](#network)
- [PostgreSQL instead of the built-in database](#postgresql-instead-of-the-built-in-database)
- [A complete example](#a-complete-example)

## Where settings go

**Recommended: a settings file.** Create `application.yml` in the folder you start the app from (next to
`barsdag.jar`), save it as UTF-8, and restart the app:

```yaml
barsdag:
  bar-name: "My Bar"
  currency: "₼"
  pricing:
    competitor-step: 0.003
```

Indentation matters: use spaces, not tabs, and keep the levels lined up as above. Put text in quotes. Write
Windows paths with forward slashes (`D:/barsdag-backups`).

**Environment variables** work too. The common settings have short names, listed in the tables below
(`BARSDAG_BAR_NAME`, `BARSDAG_CURRENCY` ...). Any other setting can be given by writing its name in capitals,
with `_` for `.` and without `-`: `barsdag.pricing.competitor-step` becomes `BARSDAG_PRICING_COMPETITORSTEP`.
On Windows, set one for good with:

```powershell
[Environment]::SetEnvironmentVariable("BARSDAG_CURRENCY", "€", "User")
```

and open a new window (or log in again) before starting the app.

**Command-line arguments** are handy for a quick test: `java -jar barsdag.jar --barsdag.currency=EUR`.

If a setting is given in several places, an argument wins over an environment variable, which wins over
`application.yml`.

> **Signs like ₼ and names with accents** must go in `application.yml` or an environment variable. On Windows, a
> command-line argument turns them into `?`, and an `application.properties` file garbles them.

Every change needs a restart of the app.

## Your venue

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `barsdag.bar-name` | `BARSDAG_BAR_NAME` | `BARSDAG` | Name on the board and in the staff app |
| `barsdag.currency` | `BARSDAG_CURRENCY` | *(none)* | One character (`$`, `€`, `₼`) is shown before prices, a code (`EUR`, `AZN`) after them. Empty: plain numbers |
| `barsdag.seed-demo-drinks` | `BARSDAG_DEMO_DRINKS` | `false` | Adds 7 sample drinks when the menu is completely empty |

## Business day

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `barsdag.business-day-start-hour` | | `6` | Hour (0–23) at which a new business day starts |
| `barsdag.auto-close-day` | `BARSDAG_AUTO_CLOSE_DAY` | `true` | Close the previous day by itself at that hour |

A business day runs from the start hour to the same hour the next morning, so a night that goes past midnight
keeps one series of order numbers (001, 002 ...) and one report.

At the start hour, the app closes the previous day by itself (closing prices saved, prices back to base, backup
made), unless an admin already closed it and nothing was sold afterwards. If the bar PC was off at that time, it
does so as soon as it is running again. Set `auto-close-day` to `false` to close days only by hand
(**Menu → Close the day**).

## First admin account

Used only when the app starts with no accounts at all.

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `barsdag.admin.username` | `BARSDAG_ADMIN_USERNAME` | `admin` | Name of the first admin account |
| `barsdag.admin.password` | `BARSDAG_ADMIN_PASSWORD` | *(random)* | Its password. Empty: a random one is printed in the console and the log |
| `barsdag.admin.reset-password` | `BARSDAG_ADMIN_RESET_PASSWORD` | `false` | Recovery: gives that account a new password at startup and enables it again. See [Troubleshooting](troubleshooting.md#forgot-the-admin-password) |

## Logins

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `barsdag.security.token-ttl` | | `12h` | How long someone stays logged in |
| `barsdag.security.max-failed-logins` | | `5` | Wrong passwords in a row (one account, one device) before a pause |
| `barsdag.security.login-lockout` | | `1m` | How long that pause lasts |
| `barsdag.security.jwt-secret` | `BARSDAG_JWT_SECRET` | *(generated)* | Key that signs logins. Leave empty: one is created in `data/jwt.secret`. Only needed (32+ characters) when several servers must accept the same logins |

Durations are written like `30s`, `10m`, `12h` or `7d`.

## Data, backups and logs

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `barsdag.data-dir` | `BARSDAG_DATA_DIR` | `./data` | Folder for the database, login key, logs and backups. A relative path is taken from the folder the app is started in |
| `barsdag.backup.dir` | `BARSDAG_BACKUP_DIR` | `<data-dir>/backups` | Where backups are written. Point it at a USB stick or a cloud-synced folder |
| `barsdag.backup.keep` | | `30` | How many backups are kept; older ones are deleted |
| `barsdag.pricing.history-days` | | `30` | Days of price history kept for the board's charts |

Log files are written to `<data-dir>/logs/barsdag.log`, one file per day, the last 30 days kept. More in
[Data and backups](data-and-backups.md).

## Pricing

What these do, with an example and advice for your menu size, is in [How prices move](pricing.md).

| Setting | Default | Meaning |
|---------|---------|---------|
| `barsdag.pricing.demand-step` | `0.02` | A sold drink goes up by this fraction per unit (0.02 = 2%) |
| `barsdag.pricing.competitor-step` | `0.02` | Every other drink goes down by this fraction per unit sold |
| `barsdag.pricing.floor-ratio` | `0.70` | Lowest price, as a fraction of the base price |
| `barsdag.pricing.ceiling-ratio` | `1.30` | Highest price, as a fraction of the base price |
| `barsdag.pricing.adjust-interval` | `10m` | How often the slow adjustment runs |
| `barsdag.pricing.drift-step` | `0.01` | Size of the slow adjustment |
| `barsdag.pricing.hot-threshold` | `8` | Units sold in one interval that make a drink climb |
| `barsdag.pricing.quiet-threshold` | `3` | Fewer units than this in one interval and the drink drifts back toward base |

## Network

| Setting | Environment variable | Default | Meaning |
|---------|----------------------|---------|---------|
| `server.port` | `PORT` | `8080` | The web port. The pages are then at `http://<address>:<port>/` |
| `barsdag.cors.allowed-origins` | `BARSDAG_CORS_ALLOWED_ORIGINS` | *(none)* | Other websites allowed to call the API from a browser, comma separated. Not needed for the built-in pages |

The app answers `GET /actuator/health` with `"status":"UP"` (or HTTP status `503` when the database or the disk has a
problem), for an uptime monitor or a watchdog script. No other management endpoints are open.

## PostgreSQL instead of the built-in database

The built-in database is enough for a venue and needs no maintenance. To use a PostgreSQL server instead, start
the app with the `postgres` profile and the connection details:

```powershell
$env:SPRING_PROFILES_ACTIVE = "postgres"
$env:DB_URL = "jdbc:postgresql://localhost:5432/barsdag"
$env:DB_USERNAME = "barsdag"
$env:DB_PASSWORD = "..."
java -jar barsdag.jar
```

The tables are created on the first start. Built-in backups only work with the built-in database; with
PostgreSQL, use `pg_dump`.

## A complete example

`application.yml` with every setting at its default, to copy and edit. Delete the lines you do not change.

```yaml
server:
  port: 8080

barsdag:
  bar-name: "BARSDAG"
  currency: ""
  seed-demo-drinks: false
  business-day-start-hour: 6
  auto-close-day: true
  data-dir: "./data"

  admin:
    username: "admin"
    password: ""            # empty: random, printed on first start
    reset-password: false

  security:
    token-ttl: 12h
    max-failed-logins: 5
    login-lockout: 1m
    jwt-secret: ""          # empty: generated into data/jwt.secret

  backup:
    dir: ""                 # empty: <data-dir>/backups
    keep: 30

  cors:
    allowed-origins: []     # e.g. ["https://board.example.com"]

  pricing:
    demand-step: 0.02
    competitor-step: 0.02
    floor-ratio: 0.70
    ceiling-ratio: 1.30
    adjust-interval: 10m
    drift-step: 0.01
    hot-threshold: 8
    quiet-threshold: 3
    history-days: 30
```
