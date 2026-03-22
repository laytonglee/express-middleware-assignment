# Express Middleware Assignment — Securing the Energy API

## Description

A secured Express.js API that serves global oil price data through a multi-layered middleware stack: IP filtering, CORS, rate limiting, and dual-mode authentication (Bearer Token + Basic Auth).

## How to Run

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start
```

The server will start on **http://localhost:3000**.

## Credentials for Testing

### Bearer Token (for `/api/oil-prices`)

```
supersecrettoken123
```

**Example request:**

```bash
curl -H "Authorization: Bearer supersecrettoken123" http://localhost:3000/api/oil-prices
```

### Basic Auth (for `/dashboard`)

| Field    | Value       |
| -------- | ----------- |
| Username | `admin`     |
| Password | `password123` |

Open **http://localhost:3000/dashboard** in a browser and enter the credentials when prompted.

## Endpoints

| Method | Endpoint          | Protection   | Description                                  |
| ------ | ----------------- | ------------ | -------------------------------------------- |
| GET    | `/api/oil-prices` | Bearer Token | Returns the JSON oil price object.           |
| GET    | `/dashboard`      | Basic Auth   | Serves an HTML page displaying oil prices.   |
| GET    | `/logout`         | None         | Clears Basic Auth session and shows message. |

## Middleware Order

1. **IP Filtering** — Only allows `127.0.0.1` and `::1` (localhost). Returns `403 Forbidden` for all other IPs.
2. **CORS** — Restricts cross-origin requests to `http://localhost:3000`.
3. **Rate Limiting** — 10 requests per 1-minute window per IP (via `express-rate-limit`).
4. **Authentication** — Route-level:
   - Bearer Token on `/api/oil-prices`
   - Basic Auth on `/dashboard`

## Dependencies

- `express` — Web framework
- `cors` — CORS middleware
- `express-rate-limit` — Rate limiting middleware
