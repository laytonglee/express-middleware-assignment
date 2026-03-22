# Express Middleware Assignment — Securing the Energy API

## Description

A secured Express.js API that serves global oil price data through a multi-layered middleware stack: IP filtering, CORS, rate limiting, and JWT-based authentication. The API endpoint uses Bearer token authentication, while the dashboard uses cookie-based JWT authentication with a login form.

## How to Run

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start
```

The server will start on **http://localhost:3000**.

## Credentials for Testing

| Field    | Value         |
| -------- | ------------- |
| Username | `admin`       |
| Password | `password123` |

### API Access (`/api/oil-prices`)

First, obtain a JWT token:

```bash
curl -X POST http://localhost:3000/auth/token \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password123"}'
```

Response:

```json
{ "token": "eyJhbGciOiJIUzI1NiIs..." }
```

Then use the token to access the API:

```bash
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/oil-prices
```

### Dashboard Access (`/dashboard`)

Open **http://localhost:3000/dashboard** in a browser. You will be redirected to a login form. Enter the credentials above to access the dashboard.

## Endpoints

| Method | Endpoint          | Protection        | Description                                            |
| ------ | ----------------- | ----------------- | ------------------------------------------------------ |
| POST   | `/auth/token`     | None              | Accepts `username` and `password`, returns a JWT token. |
| GET    | `/api/oil-prices` | Bearer Token (JWT)| Returns the JSON oil price data.                       |
| GET    | `/login`          | None              | Displays the login form.                               |
| POST   | `/login`          | None              | Validates credentials, sets JWT cookie, redirects to dashboard. |
| GET    | `/dashboard`      | Cookie JWT        | Serves an HTML page displaying oil prices.             |
| GET    | `/logout`         | None              | Clears the JWT cookie and shows a logged-out page.     |

## Middleware Order

1. **Body Parsing** — Parses JSON and URL-encoded request bodies, and cookies.
2. **IP Filtering** — Only allows `127.0.0.1` and `::1` (localhost). Returns `403 Forbidden` for all other IPs.
3. **CORS** — Restricts cross-origin requests to `http://localhost:3000`.
4. **Rate Limiting** — 10 requests per 1-minute window per IP (via `express-rate-limit`).
5. **Authentication** — Route-level:
   - **Bearer JWT** on `/api/oil-prices` — expects `Authorization: Bearer <token>` header.
   - **Cookie JWT** on `/dashboard` — reads JWT from `token` cookie; redirects to `/login` if missing or invalid.

## Dependencies

- `express` — Web framework
- `cors` — CORS middleware
- `express-rate-limit` — Rate limiting middleware
- `jsonwebtoken` — JWT token generation and verification
- `cookie-parser` — Cookie parsing middleware
