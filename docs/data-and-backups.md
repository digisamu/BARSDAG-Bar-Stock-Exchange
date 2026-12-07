# Data and backups

Everything BARSDAG knows (menu, orders, accounts, price history) is in one folder on the bar PC. This page explains
what is in it, how it is backed up and how to get it back.

## The data folder

By default the folder is `data`, next to where the app was started (`C:\barsdag\data`). Change it with
`barsdag.data-dir` (see [Configuration](configuration.md#data-backups-and-logs)).

| Path | What it is |
|------|------------|
| `data/barsdag.mv.db` | The database |
| `data/jwt.secret` | The key that signs logins. Delete it (with the app stopped) to log everyone out |
| `data/logs/barsdag.log` | Today's log; older days are `barsdag-<date>.0.log`, 30 days kept |
| `data/backups/` | Database backups, one per closed day, newest 30 kept |

Do not open or copy `barsdag.mv.db` while the app runs. Use a backup instead.

## Backups

A backup is a zip file with a copy of the database, for example `barsdag-20261206-060500.zip`. The app makes one:

- **every time a day is closed**, by hand or automatically,
- whenever an admin presses **Backups → Back up now** in the staff app.

It keeps the newest 30 and deletes older ones (`barsdag.backup.keep`). Backups are made while the app keeps
running; nobody has to stop working.

### Keep a copy somewhere else

A backup on the bar PC does not help if its disk dies or the PC is stolen. Do at least one of these:

- **Point the backup folder at a USB stick or a cloud-synced folder** (OneDrive, Google Drive, Dropbox). In
  `application.yml`:

  ```yaml
  barsdag:
    backup:
      dir: "C:/Users/Bar/OneDrive/BARSDAG backups"
  ```

- **Download a backup now and then** from **Backups → Download** onto another device.

### Restoring a backup

1. Stop the app.
2. Move `data/barsdag.mv.db` somewhere safe. Do not delete it yet.
3. Open the backup zip. It contains a single `barsdag.mv.db`: put it in the `data` folder.
4. Start the app and check the menu and the last report.
5. When everything looks right, delete the old database you moved away in step 2.

Restoring brings back the state of the moment the backup was made: orders placed after it are not in it.

## Logs

The log records every login, order, void, day close, backup and error, with the time and who did it. Look there
first when something seems wrong: `data/logs/barsdag.log` (or `journalctl -u barsdag` on Linux).

## Moving to another computer

1. On the old PC, make a backup (**Backups → Back up now**) and stop the app.
2. Copy the whole app folder (`barsdag.jar`, `application.yml` and the `data` folder) to the new PC.
3. Install Java and start the app there ([Installation](installation.md)). Logins keep working, because the
   login key moves with the data.
4. Point the TV and the tablets to the new PC's address.

## Starting over

To start with an empty system (no menu, no orders, no accounts), stop the app and move the `data` folder away.
On the next start the app creates a new database and a new admin account. Keep the old folder until you are sure
you do not need it.

## With PostgreSQL

When the app uses PostgreSQL ([Configuration](configuration.md#postgresql-instead-of-the-built-in-database)), the
data is in that database server, not in `data/barsdag.mv.db`, and the built-in backups are turned off: back up with
`pg_dump` instead. The `data` folder still holds the login key and the logs.
