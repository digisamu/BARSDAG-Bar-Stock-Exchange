# BARSDAG – Bar Stock Exchange

A self-hosted "drinks stock market" for cafés and bars: prices rise when a drink sells and drift back when it
doesn't, a live price board for the TV, and a simple till for the staff. It runs on a single computer in the venue,
with no cloud service, no external login provider and no database to install. It closes the business day by
itself, backs up its database every day, and keeps staff logged in across restarts.

```powershell
cd BARSDAG-Java
.\mvnw.cmd package -DskipTests
java -jar target\barsdag.jar
```

Then open http://localhost:8080 (price board) and http://localhost:8080/staff.html (staff; the first admin
password is printed in the console).

Everything else (setup in a venue, configuration, pricing rules, API) is in
[BARSDAG-Java/README.md](BARSDAG-Java/README.md).
