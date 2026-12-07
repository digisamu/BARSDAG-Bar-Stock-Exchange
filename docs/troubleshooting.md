# Troubleshooting

Start with the log: `data/logs/barsdag.log` in the app's folder. It records logins, orders, voids, day closes,
backups and every error.

- [The app does not start](#the-app-does-not-start)
- [Other devices cannot open the pages](#other-devices-cannot-open-the-pages)
- [The price board](#the-price-board)
- [Logging in](#logging-in)
- [Prices, currency and times](#prices-currency-and-times)
- [Building from source](#building-from-source)

## The app does not start

**`'java' is not recognized`** (or `command not found`). Java is not installed or not on the `PATH`. Install it
([Installation, step 1](installation.md#1-install-java)) and open a new window.

**`Web server failed to start. Port 8080 was already in use.`** The app is probably running already (check the
task: `Get-ScheduledTask BARSDAG`), or another program uses that port. Stop the other copy, or give BARSDAG another
port (`server.port`, see [Configuration](configuration.md#network)).

**`Database may be already in use`**. Another copy of BARSDAG uses the same `data` folder. Only one copy may run
per data folder: stop the other one.

**`Unable to establish loopback connection`** (Windows). Some security software blocks the small socket file
Java creates in the temp folder. The app already moves it to `C:\Users\Public`; if that is blocked as well, start
it with another folder you can write to:

```powershell
java "-Djdk.net.unixdomain.tmpdir=$env:USERPROFILE" -jar barsdag.jar
```

**`Found non-empty schema(s) ... but no schema history table`**. The `data` folder was made by a development
build from before the database migrations existed. Move that folder away (or set `barsdag.data-dir` to a new one)
and start again.

**`Migration checksum mismatch`**. A database migration file was changed after it had been used. That only
happens with a modified build: go back to the released `barsdag.jar`.

## Other devices cannot open the pages

1. On the bar PC itself, does <http://localhost:8080/> work? If not, the app is not running: see above.
2. Is the address right? Check it with `ipconfig` on the bar PC; it can change after a restart of the router (fix
   it with a DHCP reservation, see [Installation](installation.md#5-connect-the-other-devices)).
3. Are the devices on the same network? Guest Wi-Fi networks are often separated from the rest.
4. Is the Windows firewall blocking it? Allow port 8080 for private networks, and make sure the network is set
   to **Private** ([Installation](installation.md#5-connect-the-other-devices)).

## The price board

**It says "Reconnecting" or "Waiting for the server".** The board cannot reach the app: the bar PC is off, the app
stopped, or the network is down. The board carries on by itself as soon as the app is reachable again.

**"The market opens as soon as drinks are on the menu."** There are no drinks yet. Add some under **Menu** in the
staff app.

**The board looks old or broken after an update of the app.** Reload it (`F5`, or restart the kiosk browser).
Reload the staff tablets too.

**The text is too small or too big.** The board scales with the screen. Check the browser's zoom (`Ctrl+0` resets
it) and that the browser is in full screen (`F11`).

## Logging in

**"Too many wrong passwords. Try again in … seconds."** Wait until the time is up, then use the right password.
Only that account on that device is paused; other devices can still log in.

**"Your session has ended. Please log in again."** A login lasts 12 hours (`barsdag.security.token-ttl`). Log in
again. It also happens when an admin turned off **Can log in** for the account, or when `data/jwt.secret` was
deleted.

**"Your account is not allowed to do this."** The page or action is for admins only. Ask an admin, or ask them to
make your account an admin under **Staff**.

### Forgot the admin password

- **Another admin** can set a new one under **Staff → Set password**.
- **No other admin:** stop the app and start it once with

  ```powershell
  java -jar barsdag.jar --barsdag.admin.reset-password=true
  ```

  The `admin` account (or the one in `barsdag.admin.username`) gets a new random password, printed in the console
  and the log, and can log in again. Stop the app and start it normally, without that option, then change the
  password under **My account**.

## Prices, currency and times

**The currency shows as `?` or as strange characters.** The sign was given as a command-line argument or in an
`application.properties` file. Put it in `application.yml` (saved as UTF-8) or in an environment variable instead
([Configuration](configuration.md#where-settings-go)).

**Almost every drink is at its lowest price.** With many drinks and a busy night, the default pricing pushes the
drinks that are not ordered down to their floor. Lower `barsdag.pricing.competitor-step` as described in
[How prices move](pricing.md#tuning-the-market-for-your-menu).

**Prices did not go back to normal this morning.** The day closes by itself at 06:00 only when
`barsdag.auto-close-day` is on (the default) and the app is running. Close it by hand under **Menu → Close the
day**.

**Order times or the business day are wrong.** The app uses the bar PC's clock and time zone. Check them in the
PC's date and time settings.

## Building from source

**The first build fails while downloading.** The first build downloads Maven, the libraries and Node.js. Check the
internet connection (and the proxy, if your network uses one) and try again.

**`npm ci` fails.** Delete `BARSDAG-Frontend/node_modules` and build again. If `package.json` was changed, run
`npm install` in `BARSDAG-Frontend` first so that `package-lock.json` matches.

More about building is in [Development](development.md).
