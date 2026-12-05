# BARSDAG – Bar Stock Exchange

A self-hosted "drinks stock market" for cafés and bars. Drink prices go up when people buy them and drift down
when nobody does, and a big-screen price board shows it live. It runs on one computer in your venue: no cloud
service, no external login provider and no database server to install.

- **Price board** (`/`): put it on a TV or projector. Updates every few seconds, with a ticker tape.
- **Staff till** (`/staff.html`): bartenders tap drinks to build an order; each order gets a number for the day.
- **Admin tools** on the same page: the menu, staff accounts, voiding orders, "close the day" and a daily sales report.

## Quick start

You need **Java 21 or newer** ([Adoptium Temurin](https://adoptium.net/) is fine). Nothing else.

```powershell
cd BARSDAG-Java
.\mvnw.cmd package -DskipTests
java -jar target\barsdag.jar
```

On macOS/Linux use `./mvnw package -DskipTests` and `java -jar target/barsdag.jar`.

On the first start the app creates an `admin` account and prints its password in the console:

```
==============================================================
 First start: created the admin account
   username: admin
   password: <random password>
 Log in at /staff.html and change this password.
==============================================================
```

Then open:

| Page | Address | Who |
|------|---------|-----|
| Price board | http://localhost:8080/ | Everyone (no login) |
| Staff till + admin | http://localhost:8080/staff.html | Staff accounts |

Want to try it with some drinks right away? Start it with `--barsdag.seed-demo-drinks=true` (only adds drinks when
the menu is empty).

### Using it in the venue

- Run the app on one computer that stays on during opening hours (the "bar PC").
- Other devices on the same network (a TV with a browser, bartender tablets or phones) open
  `http://<bar-pc-ip>:8080/` and `http://<bar-pc-ip>:8080/staff.html`. Find the IP with `ipconfig` (Windows) or
  `ip addr` (Linux). On Windows, allow Java through the firewall for *private* networks when asked.
- In **Staff**, the admin creates an account for every bartender. There is no public sign-up.
- Use the staff page on your own (staff/private) Wi-Fi, not the guest network: this is plain HTTP inside your venue.
- At the end of the night an admin can press **Menu → Close the day…**: every drink keeps its closing price and goes
  back to its base price for tomorrow. If nobody does, the app closes the day by itself when the next business day
  starts (06:00), or as soon as it is running again if the computer was off.

### Before the first night

1. Log in as `admin` and change the password (**Account** tab of the staff page).
2. Set your venue's name and currency (`BARSDAG_BAR_NAME`, `BARSDAG_CURRENCY`, see [Configuration](#configuration)).
3. Build the menu and create an account for every bartender.
4. Point `BARSDAG_BACKUP_DIR` at a USB stick or a cloud-synced folder (see [Backups](#backups)).
5. Turn off sleep on the bar PC while the venue is open, and start the app automatically (below).

### Start it automatically (Windows)

Copy `target\barsdag.jar` to a folder of its own, e.g. `C:\barsdag`, then run this once in PowerShell. The app
starts in the background when you log in to Windows, restarts if it crashes, and keeps its data in
`C:\barsdag\data`:

```powershell
$action = New-ScheduledTaskAction -Execute "javaw.exe" -Argument "-jar C:\barsdag\barsdag.jar" -WorkingDirectory "C:\barsdag"
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName "BARSDAG" -Action $action -Trigger (New-ScheduledTaskTrigger -AtLogOn) -Settings $settings
```

Settings go in the task as arguments (`-jar C:\barsdag\barsdag.jar --barsdag.currency=EUR`) or as user environment
variables. Without a console window, the first admin password is in `C:\barsdag\data\logs\barsdag.log`.
Stop it with `Stop-ScheduledTask BARSDAG`, remove it with `Unregister-ScheduledTask BARSDAG`.

On Linux, use a systemd service with `WorkingDirectory=/opt/barsdag`, `ExecStart=/usr/bin/java -jar barsdag.jar`
and `Restart=on-failure`.

### Where is my data?

Everything is stored in the `data/` folder next to where you started the app. Set `BARSDAG_DATA_DIR` to keep it
somewhere else.

| Path | What it is |
|------|------------|
| `data/barsdag.mv.db` | The database |
| `data/jwt.secret` | Key that signs logins. Delete it (with the app stopped) to log everyone out |
| `data/logs/` | Log files, one per day, 30 days kept |
| `data/backups/` | A backup of the database for every closed day, 30 kept |

### Backups

Every time a day is closed (by hand or automatically) the app writes a backup such as
`data/backups/barsdag-20261206-060500.zip` while it keeps running. Only the newest 30 are kept.

A backup on the same computer does not help if the disk dies. Point `BARSDAG_BACKUP_DIR` at a USB stick or a
folder that is synced to the cloud (OneDrive, Google Drive, Dropbox), or copy the files somewhere else now and then.
An admin can also make a backup at any time with `POST /api/backups` (see [API_TESTING.md](API_TESTING.md)).

**To restore a backup:**

1. Stop the app.
2. Move `data/barsdag.mv.db` somewhere safe (do not delete it yet).
3. Unzip the backup into the `data/` folder; it contains a single `barsdag.mv.db`.
4. Start the app and check the menu and the last report.

Backups are built in for the embedded database only. With PostgreSQL, use `pg_dump`.

## Configuration

Set these as environment variables, or as `--name=value` arguments (e.g. `--barsdag.currency=EUR`).
All settings with comments are in [`application.properties`](src/main/resources/application.properties).

| Environment variable | Default | Meaning |
|----------------------|---------|---------|
| `BARSDAG_BAR_NAME` | `BARSDAG` | Name shown on the board and the staff page |
| `BARSDAG_CURRENCY` | *(none)* | `$`, `€`, `₼` (shown before the price) or `EUR`, `AZN` (shown after) |
| `PORT` | `8080` | Web port |
| `BARSDAG_DATA_DIR` | `./data` | Folder for the database, login key, logs and backups |
| `BARSDAG_BACKUP_DIR` | `<data dir>/backups` | Where backups go; `barsdag.backup.keep` (default `30`) sets how many are kept |
| `BARSDAG_ADMIN_USERNAME` | `admin` | Name of the first admin account (first start only) |
| `BARSDAG_ADMIN_PASSWORD` | *(random)* | Password of the first admin account (first start only) |
| `BARSDAG_ADMIN_RESET_PASSWORD` | `false` | Recovery: reset the admin account's password at startup (see Troubleshooting) |
| `BARSDAG_JWT_SECRET` | *(from `data/jwt.secret`)* | Only for several servers sharing logins: 32+ characters |
| `BARSDAG_DEMO_DRINKS` | `false` | Add a demo menu on first start |
| `BARSDAG_AUTO_CLOSE_DAY` | `true` | Close the previous day by itself when a new business day starts |
| `BARSDAG_CORS_ALLOWED_ORIGINS` | *(none)* | Other websites allowed to call the API from a browser, comma separated |

`barsdag.business-day-start-hour` (default `6`) sets when a new business day begins, so a night that goes past
midnight keeps one set of order numbers and one sales report. At that hour the previous day is closed automatically
unless an admin already closed it and nothing was sold afterwards; set `BARSDAG_AUTO_CLOSE_DAY=false` to only close
days by hand.

After **5 wrong passwords in a row** for one account from one device, that device has to wait a minute before
trying that account again (`barsdag.security.max-failed-logins`, `login-lockout`). Other devices are not affected.

**Health check.** `GET /actuator/health` answers `{"status":"UP"}` (or `503` when the database or disk has a
problem), for an uptime monitor or a watchdog script. No other details or management endpoints are exposed.

### Pricing rules

All prices are kept between **70 % and 130 % of the base price** you set for the drink.

| When | What happens | Setting |
|------|--------------|---------|
| A drink is sold | It goes **up 2 % per unit**; every other drink goes **down 2 % per unit** | `barsdag.pricing.demand-step`, `competitor-step` |
| Every 10 minutes | A drink that sold **8+ units** goes up 1 % | `adjust-interval`, `hot-threshold`, `drift-step` |
| Every 10 minutes | A drink that sold **fewer than 3** drifts 1 % back toward its base price | `quiet-threshold` |
| Close the day | Closing price is saved, the price goes back to base | |

Every line of an order is charged the price at that moment, and the market moves before the next line, exactly
as if the drinks had been rung up one by one. Concurrent sales from several tills are applied one at a time.

### PostgreSQL (optional)

The embedded database is enough for a venue. To use PostgreSQL instead:

```powershell
$env:SPRING_PROFILES_ACTIVE = "postgres"
$env:DB_URL = "jdbc:postgresql://localhost:5432/barsdag"
$env:DB_USERNAME = "barsdag"
$env:DB_PASSWORD = "..."
java -jar target\barsdag.jar
```

## Troubleshooting

Start with the log: `data/logs/barsdag.log` records logins, orders, voids, day closes, backups and errors.

**Startup fails with `Unable to establish loopback connection`** (Windows). Some security software blocks the
socket file Java creates in `%TEMP%`. The app already moves it to `C:\Users\Public`; if that is blocked as well,
start with another folder you can write to:

```powershell
java "-Djdk.net.unixdomain.tmpdir=$env:USERPROFILE" -jar target\barsdag.jar
```

**"Too many wrong passwords. Try again in … seconds."** Wait until the time is up, then use the right
password. Only that account on that device is paused.

**Startup fails with `Found non-empty schema(s) ... but no schema history table`.** The `data/` folder was made
by a development build from before the database migrations existed. Move that folder away (or set
`BARSDAG_DATA_DIR` to a new one) and start again.

**Forgot the admin password.** Another admin can set a new one under **Staff → Set password**. If there is no
other admin, stop the app and start it once with `--barsdag.admin.reset-password=true`: the `admin` account gets
a new random password (printed in the console) and is re-enabled. Then restart normally without that option.

## For developers

```powershell
.\mvnw.cmd test                  # pricing rules, login limits, day close, backups + end-to-end API tests
.\mvnw.cmd spring-boot:run       # run from source
```

Spring Boot 4 (Java 21), Spring Security with locally signed JWTs, Spring Data JPA (H2 by default), Flyway, and a
plain HTML/JavaScript front end in `src/main/resources/static` with no build step.

```
src/main/java/org/digitalducks/barsdag
├── config/     settings (BarsdagProperties), security rules, first-start setup
├── security/   login tokens (JwtService), the request filter, the wrong-password limit
├── user/       staff accounts, login, password changes
├── drink/      the menu, the pricing rules (PricingEngine), the periodic market move, closing the day
├── order/      orders, their sale lines and the daily sales report
├── backup/     database backups
└── common/     error responses and the business-day clock
```

**Database changes** go in a new Flyway migration, `src/main/resources/db/migration/V2__what_changed.sql`, written
so it runs on both H2 and PostgreSQL. Never edit a migration that has already been used: the app refuses to start
if a released migration has changed. Hibernate only validates the tables (`ddl-auto=validate`).

The REST API is described in [API_TESTING.md](API_TESTING.md).

## Project origin

This project started as a task during a probation period at Rakuten and was later continued by DigitalDucks.

## License

MIT, see [LICENSE](../LICENSE).
