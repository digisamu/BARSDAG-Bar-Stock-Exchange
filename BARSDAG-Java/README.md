# BARSDAG backend

The Spring Boot application: the REST API, the pricing engine, the database and the scheduled jobs. Its Maven
build also builds the web pages from [`../BARSDAG-Frontend`](../BARSDAG-Frontend) and packs everything into one
file, `target/barsdag.jar`.

```powershell
.\mvnw.cmd package                 # build target\barsdag.jar (tests included)
java -jar target\barsdag.jar       # run it: http://localhost:8080/ and /staff
.\mvnw.cmd test                    # run the tests
.\mvnw.cmd spring-boot:run         # run from source
```

Needs a JDK 21 or newer; Maven and Node.js are downloaded by the build. Add `-Dskip.installnodenpm -Dskip.npm` to
skip the web pages when only Java changed. On Linux and macOS use `./mvnw`.

## Where things are

```
src/main/java/org/digitalducks/barsdag
├── config/     settings, security rules, page routes, first-start setup
├── security/   login tokens, the wrong-password limit
├── user/       staff accounts and logging in
├── drink/      the menu
├── market/     pricing, the 10-minute adjustment, price history, the board's data
├── day/        closing the business day
├── order/      orders, voids, the daily report
├── backup/     database backups
└── common/     error responses, the business-day clock

src/main/resources
├── application.properties     every setting, with defaults and comments
└── db/migration/              Flyway migrations (never edit a released one)
```

## Documentation

- [Development guide](../docs/development.md): architecture, how things work, conventions, tests, database changes
- [REST API](../docs/api.md)
- [Configuration](../docs/configuration.md)
- [All documentation](../docs/README.md)
