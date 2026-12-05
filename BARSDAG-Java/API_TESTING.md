# BARSDAG REST API

Base URL: `http://localhost:8080`. Request and response bodies are JSON.

Log in to get a token, then send it with every protected call:

```
Authorization: Bearer <token>
```

Errors always look like this ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem details):

```json
{ "title": "Bad Request", "status": 400, "detail": "items[0].quantity: must be greater than or equal to 1" }
```

`401` means not logged in (or the token expired / the account was disabled), `403` means the account's role is
not allowed to do this, `429` means too many wrong passwords (see below).

Browsers only let pages from other websites call the API if those websites are listed in
`BARSDAG_CORS_ALLOWED_ORIGINS`. `GET /actuator/health` is public and returns only `{"status":"UP"}`.

## Who can call what

| Endpoint | Public | STAFF | ADMIN |
|----------|:-----:|:-----:|:-----:|
| `GET /api/settings`, `GET /api/drinks`, `GET /api/drinks/{id}` | ✓ | ✓ | ✓ |
| `POST /api/auth/login` | ✓ | ✓ | ✓ |
| `GET /api/auth/me`, `POST /api/auth/password` | | ✓ | ✓ |
| `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`, `POST /api/drinks/{id}/sell` | | ✓ | ✓ |
| `DELETE /api/orders/{id}` (void) | | | ✓ |
| `POST/PUT/DELETE /api/drinks...`, `GET /api/drinks/archived`, `POST /api/drinks/close-day` | | | ✓ |
| `/api/users...`, `GET /api/sales/summary`, `/api/backups...` | | | ✓ |

## Walkthrough with curl

The examples use bash syntax. In PowerShell, use `curl.exe` and escape the inner quotes, or use `Invoke-RestMethod`.

### Log in

```bash
curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<password from the console>"}'
```

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresAt": "2026-12-06T10:15:00Z",
  "user": { "id": 1, "username": "admin", "role": "ADMIN", "enabled": true, "createdAt": "2026-12-05T22:15:00" }
}
```

```bash
TOKEN=eyJhbGciOiJIUzI1NiJ9...
```

A wrong username or password gives `401`. After 5 wrong passwords in a row for the same username from the same
address, further attempts get `429 Too Many Requests` with a `Retry-After` header (seconds) until the lockout
(1 minute by default) is over.

### Build the menu (admin)

```bash
curl -s -X POST http://localhost:8080/api/drinks \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Lager","description":"0.5 l","basePrice":4.00}'
```

```json
{
  "id": 1, "name": "Lager", "description": "0.5 l",
  "basePrice": 4.00, "currentPrice": 4.00, "closingPrice": null,
  "minPrice": 2.80, "maxPrice": 5.20, "changePercent": 0.0, "active": true
}
```

- `PUT /api/drinks/{id}` with the same body edits a drink. A new `basePrice` resets the current price.
  Send `"active": true` to restore an archived drink.
- `DELETE /api/drinks/{id}` archives the drink (off the menu, sales history kept).
- `GET /api/drinks/archived` lists archived drinks.
- `POST /api/drinks/close-day` ends the business day: `closingPrice = currentPrice`, `currentPrice = basePrice`.
  It returns the menu. If nobody calls it, the app does the same by itself once the next business day starts.

### Read the board (public)

```bash
curl -s http://localhost:8080/api/drinks
```

Returns the drinks on the menu, sorted by name, in the format above.

### Add staff (admin)

```bash
curl -s -X POST http://localhost:8080/api/users \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"username":"anna","password":"choose-a-password","role":"STAFF"}'
```

- `GET /api/users` lists accounts.
- `PUT /api/users/{id}` with any of `{"role":"ADMIN"}`, `{"enabled":false}`, `{"password":"..."}`.
- `DELETE /api/users/{id}` deletes an account (their orders stay in the history).
- You cannot disable, demote or delete yourself, and the last active admin cannot be removed.
- `POST /api/auth/password` with `{"currentPassword":"...","newPassword":"..."}` changes your own password.

### Sell (staff)

```bash
curl -s -X POST http://localhost:8080/api/orders \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"note":"table 4","items":[{"drinkId":1,"quantity":2},{"drinkId":2,"quantity":1}]}'
```

```json
{
  "id": 1, "number": "001", "createdAt": "2026-12-05T22:31:04", "createdBy": "anna", "note": "table 4",
  "total": 9.92, "voided": false, "voidedAt": null, "voidedBy": null,
  "items": [
    { "drinkId": 1, "drinkName": "Lager", "quantity": 2, "unitPrice": 4.00, "lineTotal": 8.00 },
    { "drinkId": 2, "drinkName": "Cola",  "quantity": 1, "unitPrice": 1.92, "lineTotal": 1.92 }
  ]
}
```

- `number` restarts at `001` every business day.
- Quantities are 1–99 per line; a drink listed twice is added up.
- Quick sale of one drink: `POST /api/drinks/{id}/sell?quantity=1` (same response).
- `GET /api/orders?limit=50` lists the latest orders, `GET /api/orders/{id}` one order.
- `DELETE /api/orders/{id}` voids an order (admin) and returns it with `"voided": true`, `voidedAt` and
  `voidedBy`. The order stays on record but no longer counts as a sale; voiding it twice gives `409`.
  Prices are not rolled back.

### Daily report (admin)

```bash
curl -s "http://localhost:8080/api/sales/summary?day=2026-12-05" -H "Authorization: Bearer $TOKEN"
```

```json
{
  "day": "2026-12-05", "from": "2026-12-05T06:00:00", "to": "2026-12-06T06:00:00",
  "orders": 2, "unitsSold": 4, "revenue": 11.88, "voidedOrders": 0, "voidedTotal": 0.00,
  "drinks": [
    { "drinkId": 1, "name": "Lager", "unitsSold": 2, "revenue": 8.00 },
    { "drinkId": 2, "name": "Cola",  "unitsSold": 2, "revenue": 3.88 }
  ]
}
```

Without `day` it reports the current business day. Voided orders are left out of `orders`, `unitsSold` and
`revenue` and counted in `voidedOrders` / `voidedTotal` instead.

### Backups (admin, embedded database only)

```bash
curl -s -X POST http://localhost:8080/api/backups -H "Authorization: Bearer $TOKEN"
```

```json
{ "name": "barsdag-20261206-021500.zip", "sizeBytes": 48211, "createdAt": "2026-12-06T02:15:00" }
```

- `GET /api/backups` lists the backups, newest first.
- `GET /api/backups/{name}` downloads one (`curl -OJ ...`).
- A backup is also made automatically every time a day is closed. With PostgreSQL these endpoints answer `409`.
