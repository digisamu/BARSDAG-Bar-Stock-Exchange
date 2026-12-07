<p align="center">
  <img src="BARSDAG-Frontend/public/favicon.svg" width="72" height="72" alt="">
</p>

<h1 align="center">BARSDAG · the bar stock exchange</h1>

<p align="center">
  Drink prices that move like a stock market, live on your TV.<br>
  Self-hosted for cafés and bars: one file, runs on any PC in the venue, no cloud, no subscription.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/installation.md">Install in a venue</a> ·
  <a href="docs/staff-guide.md">Staff guide</a> ·
  <a href="docs/pricing.md">How prices move</a> ·
  <a href="docs/README.md">All docs</a>
</p>

![The price board on a TV](docs/images/board.png)

## What it does

Every drink has a normal price. When guests order a drink, it gets a little more expensive and the other drinks
get a little cheaper. Nobody ordering the cider? It becomes a bargain. Everyone on the lager? Its price climbs.
The **price board** on the TV shows it all live, with charts, like a trading floor, and your guests start playing
the market.

Prices always stay within limits you set (by default 70% to 130% of the normal price), and every morning the
market opens again at the normal prices.

## Features

**The price board, for your guests**
- A live tile per drink: price, change since opening (▲ ▼), a chart of today, low, high and how many were sold
- One drink at a time large, with its full price chart; the biggest risers and the best bargains; a ticker tape
- Fills any screen from a phone to a 4K TV, updates every 3 seconds, reconnects by itself

**The staff app, for bartenders**
- A till made for touch: tap drinks, adjust amounts, add a table note, place the order
- Each order gets a number for the day; works on tablets, phones and PCs
- Everyone has their own login, so every order shows who took it

**For managers**
- Menu with base prices, archive and restore
- Void a wrong order: it stays on record but no longer counts
- Daily report with revenue, orders, best sellers and revenue per hour
- Staff accounts with two roles (staff and admin)

**For the owner**
- Runs on one computer in the venue: no internet needed while you are open, your data stays with you
- One file to run (`java -jar barsdag.jar`), a built-in database, nothing else to install
- Closes the business day by itself at 06:00 and backs up the database every day
- Logins stay valid across restarts, and repeated wrong passwords are slowed down

## Screenshots

| Till | Daily report |
|------|--------------|
| ![Taking an order on the till](docs/images/staff-till.png) | ![The daily report with revenue per hour and per drink](docs/images/staff-report.png) |

<p align="center">
  <img src="docs/images/phone-board.png" width="260" alt="The price board on a phone">
  &nbsp;&nbsp;
  <img src="docs/images/phone-till.png" width="260" alt="The till on a phone">
</p>

## Quick start

You need **Java 21 or newer** ([Temurin](https://adoptium.net/temurin/releases/) is free).

```powershell
cd BARSDAG-Java
.\mvnw.cmd package -DskipTests
java -jar target\barsdag.jar --barsdag.seed-demo-drinks=true
```

On Linux or macOS: `./mvnw package -DskipTests` and `java -jar target/barsdag.jar`. The first build downloads
what it needs (Maven, Node.js), so it needs an internet connection once.

Then open:

| | Address |
|-|---------|
| Price board | <http://localhost:8080/> |
| Staff app | <http://localhost:8080/staff>, log in as `admin` with the password printed in the console |

`--barsdag.seed-demo-drinks=true` adds a few sample drinks to try it with. Leave it out for a real menu.

## Running it in a venue

```mermaid
flowchart LR
    PC["Bar PC<br/>runs barsdag.jar<br/>keeps the data"]
    TV["TV<br/>price board"]
    Tablets["Tablets and phones<br/>staff app"]
    TV -- "Wi-Fi / LAN" --- PC
    Tablets -- "Wi-Fi / LAN" --- PC
```

One computer runs the app; the TV and the staff devices open it in a browser over your network.
[Installation](docs/installation.md) walks you through it step by step: the bar PC, your venue's name and
currency, the TV in full screen, staff tablets, starting automatically, and a checklist for the first night.

## Documentation

| | |
|-|-|
| [Installation](docs/installation.md) | Set it up in a venue, start it automatically, update it |
| [Staff guide](docs/staff-guide.md) | Taking orders, the menu, closing the day, accounts, reports, backups |
| [How prices move](docs/pricing.md) | The rules, an example, and tuning for your menu |
| [Configuration](docs/configuration.md) | Every setting, in one `application.yml` file |
| [Data and backups](docs/data-and-backups.md) | Where the data is, backups, restoring, moving to another PC |
| [Troubleshooting](docs/troubleshooting.md) | When something does not work |
| [Development](docs/development.md) | Architecture, building, tests, conventions |
| [REST API](docs/api.md) | Every endpoint with examples |

## For developers

| | |
|-|-|
| Backend | Java 21, Spring Boot 4, Spring Security (local JWT logins), Spring Data JPA, Flyway, H2 (or PostgreSQL) |
| Frontend | React 19, TypeScript, Vite, hand-made SVG charts |
| Build | Maven builds both into one jar; Node.js is downloaded by the build |

```
.
├── BARSDAG-Java/        backend: Spring Boot app and the Maven build that makes barsdag.jar
├── BARSDAG-Frontend/    web pages: the price board and the staff app (React + TypeScript)
└── docs/                documentation
```

```powershell
cd BARSDAG-Java
.\mvnw.cmd test                 # backend tests (also builds the pages)
.\mvnw.cmd spring-boot:run      # backend on :8080

cd ..\BARSDAG-Frontend
npm install
npm run dev                     # pages with instant reload on :5173
```

Everything else is in the [development guide](docs/development.md).

## Origin

This project started as a task during a probation period at Rakuten and was later continued by DigitalDucks.

## License

[MIT](LICENSE)
