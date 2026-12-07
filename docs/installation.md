# Installing BARSDAG in your venue

This guide takes you from nothing to a working setup: the app running on one computer, the price board on a TV
and the till on your staff's tablets or phones. It takes about 30 minutes.

- [What you need](#what-you-need)
- [1. Install Java](#1-install-java)
- [2. Get barsdag.jar](#2-get-barsdagjar)
- [3. First start](#3-first-start)
- [4. Name, currency and other settings](#4-name-currency-and-other-settings)
- [5. Connect the other devices](#5-connect-the-other-devices)
- [6. Set up the TV](#6-set-up-the-tv)
- [7. Set up the staff devices](#7-set-up-the-staff-devices)
- [8. Start it automatically](#8-start-it-automatically)
- [Checklist before the first night](#checklist-before-the-first-night)
- [Updating to a new version](#updating-to-a-new-version)

## What you need

| What | Notes |
|------|-------|
| **One computer that stays on while you are open** (the "bar PC") | Windows 10/11, Linux or macOS. A normal office PC or laptop is plenty. Everything (database, backups) lives on it. |
| **Java 21 or newer** on that computer | Free, see step 1. Nothing else has to be installed: the database is built in. |
| **A screen for the price board** | A smart TV with a web browser, or any TV connected by HDMI to a small PC, an HDMI stick or an old laptop. |
| **Devices for the staff** | Any tablet, phone or computer with a web browser. |
| **One network for all of them** | Your staff Wi-Fi or wired network. Keep the staff app off the guest Wi-Fi. |

No internet connection is needed while the bar is open. Everything runs inside your venue.

## 1. Install Java

Download **Temurin JRE 21** (or newer) from [adoptium.net](https://adoptium.net/temurin/releases/) and install
it. On Windows, pick the `.msi` installer and keep the option that adds Java to the `PATH`.

Check it in a new PowerShell (or terminal) window:

```powershell
java -version
```

It should print `openjdk version "21..."` or higher.

## 2. Get barsdag.jar

The whole app is one file, `barsdag.jar`. If someone built it for you, use that file. To build it yourself from
this repository (needs an internet connection the first time, nothing else installed):

```powershell
cd BARSDAG-Java
.\mvnw.cmd package -DskipTests
```

The file is then `BARSDAG-Java\target\barsdag.jar`. On Linux or macOS use `./mvnw package -DskipTests`.

Make a folder for the app on the bar PC, for example `C:\barsdag`, and copy `barsdag.jar` into it. The app keeps
its data in a `data` folder next to it.

## 3. First start

```powershell
cd C:\barsdag
java -jar barsdag.jar
```

After a few seconds the console shows the first admin account:

```
==============================================================
 First start: created the admin account
   username: admin
   password: <random password>
 Log in at /staff and change this password.
==============================================================
```

1. Open <http://localhost:8080/staff> on the bar PC and log in with that password.
2. Go to **My account** and change the password right away.
3. Open <http://localhost:8080/> in another tab: that is the price board.

To try it out with sample drinks, start it once with `java -jar barsdag.jar --barsdag.seed-demo-drinks=true`
(only adds drinks while the menu is empty). Archive them later under **Menu**.

To stop the app, press `Ctrl+C` in its console window.

## 4. Name, currency and other settings

The board shows your venue's name and prices with your currency. Create a text file called `application.yml` in
the app's folder (`C:\barsdag\application.yml`, next to `barsdag.jar`), for example with Notepad:

```yaml
barsdag:
  bar-name: "My Bar"
  currency: "₼"
```

Save it as UTF-8 (Notepad's default), then stop and start the app. A one-character sign (`$`, `€`, `₼`) is shown
before the price; a code (`EUR`, `AZN`) after it.

All other settings (when the business day starts, backups, login rules, pricing) go in the same file. They are
listed in [Configuration](configuration.md); the defaults are fine for most venues.

## 5. Connect the other devices

Find the bar PC's address in the local network:

```powershell
ipconfig
```

Look for **IPv4 Address** of your Wi-Fi or Ethernet adapter, for example `192.168.1.20`. Then, on any device in
the same network:

| Page | Address |
|------|---------|
| Price board | `http://192.168.1.20:8080/` |
| Staff app | `http://192.168.1.20:8080/staff` |

**Windows firewall.** The first time the app starts, Windows asks whether Java may use the network. Allow it for
**private networks**. If you missed the question, or the other devices cannot connect, run this once in a
PowerShell window opened with **Run as administrator**:

```powershell
New-NetFirewallRule -DisplayName "BARSDAG" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private
```

Also check that Windows treats your network as **Private** (Settings → Network & internet → your network →
Network profile type).

**Keep the address fixed.** Routers can give the bar PC a different address after a restart. In your router's
settings, reserve the current address for the bar PC (often called *DHCP reservation* or *static lease*), so the
TV and tablets keep working.

## 6. Set up the TV

The board is a web page made for a TV: it fills any screen size, updates every few seconds and pages through the
drinks when there are more than fit.

**Smart TV:** open the TV's web browser, go to `http://<bar-pc-address>:8080/` and switch the browser to full
screen.

**PC, laptop or HDMI stick connected to the TV** (more reliable): open the board in Edge or Chrome in kiosk mode,
which hides everything except the page:

```powershell
Start-Process msedge "--kiosk http://192.168.1.20:8080/ --edge-kiosk-type=fullscreen"
```

or `chrome.exe --kiosk http://192.168.1.20:8080/`. Close it with `Alt+F4`. You can put that command in the
device's startup folder (`shell:startup`) so the board appears whenever it is switched on.

On the device that shows the board, turn off the screen saver and sleep. If the bar PC restarts, the board shows
**Reconnecting** and carries on by itself when the app is back.

## 7. Set up the staff devices

1. As admin, open **Staff → Add account** and create an account for every bartender (role **Staff**) and
   manager (role **Admin**). Everyone gets their own login, so orders show who took them.
2. On each tablet or phone, open `http://<bar-pc-address>:8080/staff` and log in.
3. Add the page to the home screen (Safari: Share → *Add to Home Screen*; Chrome: ⋮ → *Add to Home screen*) so
   it opens with one tap.

People stay logged in for 12 hours, also when the bar PC restarts. On a shared device, log out at the end of a
shift (**My account → Log out**). How to use the till is in the [Staff guide](staff-guide.md).

## 8. Start it automatically

### Windows

The bar PC should start the app by itself. Run this once in PowerShell. The app then starts in the background
when you log in to Windows, restarts if it crashes, and keeps its data in `C:\barsdag\data`:

```powershell
$action = New-ScheduledTaskAction -Execute "javaw.exe" -Argument "-jar C:\barsdag\barsdag.jar" -WorkingDirectory "C:\barsdag"
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName "BARSDAG" -Action $action -Trigger (New-ScheduledTaskTrigger -AtLogOn) -Settings $settings
```

- It runs without a console window. Messages, including a first admin password, go to
  `C:\barsdag\data\logs\barsdag.log`.
- Start or stop it by hand with `Start-ScheduledTask BARSDAG` and `Stop-ScheduledTask BARSDAG`; remove it with
  `Unregister-ScheduledTask BARSDAG`.
- Let Windows log in to the bar PC by itself after a power cut, or the task does not start until someone logs in.
- Keep the PC awake while plugged in: `powercfg /change standby-timeout-ac 0`.

### Linux

Copy `barsdag.jar` (and your `application.yml`) to `/opt/barsdag` and create
`/etc/systemd/system/barsdag.service`:

```ini
[Unit]
Description=BARSDAG drinks exchange
After=network-online.target
Wants=network-online.target

[Service]
User=barsdag
WorkingDirectory=/opt/barsdag
ExecStart=/usr/bin/java -jar /opt/barsdag/barsdag.jar
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo useradd --system --home /opt/barsdag barsdag
sudo chown -R barsdag: /opt/barsdag
sudo systemctl enable --now barsdag
journalctl -u barsdag -f      # watch the log, including the first admin password
```

### macOS

Start it from Terminal with `java -jar barsdag.jar` in its folder, or add a LaunchAgent if it should start at
login.

## Checklist before the first night

- [ ] The admin password is changed (**My account**).
- [ ] Name and currency are set and show on the board.
- [ ] The menu is complete, with the base prices you normally charge (**Menu**).
- [ ] Every bartender has their own account (**Staff**) and has placed a test order.
- [ ] Test orders are voided (**Orders → Void**) so they do not count in the report.
- [ ] The board runs full screen on the TV.
- [ ] The app starts by itself after a restart of the bar PC (try it once).
- [ ] Backups also go somewhere off the bar PC: a USB stick or a cloud-synced folder (see
      [Data and backups](data-and-backups.md)).
- [ ] Sleep is turned off on the bar PC and on the device that shows the board.

## Updating to a new version

1. Make a backup: **Backups → Back up now**.
2. Stop the app (`Stop-ScheduledTask BARSDAG`, or `Ctrl+C` in its console).
3. Replace `barsdag.jar` with the new one. Keep the `data` folder and `application.yml`.
4. Start the app again. It upgrades the database by itself on the first start.
5. Reload the board and the staff app in the browsers.
