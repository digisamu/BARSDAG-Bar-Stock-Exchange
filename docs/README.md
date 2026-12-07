# BARSDAG documentation

Pick the guide for what you want to do.

## Running a venue

| Guide | For | What it covers |
|-------|-----|----------------|
| [Installation](installation.md) | Owner / whoever sets it up | The bar PC, first start, the TV, staff tablets, starting automatically, updates |
| [Staff guide](staff-guide.md) | Bartenders and managers | Taking orders on the till, the menu, closing the day, accounts, reports, backups |
| [How prices move](pricing.md) | Owner / manager | The pricing rules with an example, and how to tune them for your menu |
| [Configuration](configuration.md) | Whoever sets it up | Every setting: name, currency, business day, logins, backups, PostgreSQL |
| [Data and backups](data-and-backups.md) | Owner | Where the data lives, backups, restoring, moving to another computer |
| [Troubleshooting](troubleshooting.md) | Everyone | What to do when something does not work |

## Building on it

| Guide | What it covers |
|-------|----------------|
| [Development](development.md) | How the code is organised, building, running from source, tests, database changes |
| [REST API](api.md) | Every endpoint with curl examples, for connecting other systems |

## The short version

1. Install Java 21+, put `barsdag.jar` in a folder, run `java -jar barsdag.jar`.
2. Copy the admin password from the console, open `http://localhost:8080/staff`, log in and change it.
3. Add your drinks under **Menu** and an account for every bartender under **Staff**.
4. Open `http://<bar-pc-address>:8080/` on the TV and `http://<bar-pc-address>:8080/staff` on the staff tablets.
