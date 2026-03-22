const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = 3000;

// ============================================================
// Configuration
// ============================================================

// Bearer token for /api/oil-prices
const BEARER_TOKEN = "supersecrettoken123";

// Basic Auth credentials for /dashboard
const BASIC_AUTH_USER = "admin";
const BASIC_AUTH_PASS = "password123";

// ============================================================
// Static Oil Price Data
// ============================================================

const oilPriceData = {
  market: "Global Energy Exchange",
  last_updated: "2026-03-15T12:55:00Z",
  currency: "USD",
  data: [
    {
      symbol: "WTI",
      name: "West Texas Intermediate",
      price: 78.45,
      change: 0.12,
    },
    {
      symbol: "BRENT",
      name: "Brent Crude",
      price: 82.3,
      change: -0.05,
    },
    {
      symbol: "NAT_GAS",
      name: "Natural Gas",
      price: 2.15,
      change: 0.02,
    },
  ],
};

// ============================================================
// Middleware Layer 1: IP Filtering
// ============================================================
// Only allow requests from localhost (127.0.0.1 or ::1).
// All other IPs receive a 403 Forbidden response.

app.use((req, res, next) => {
  const clientIP = req.ip || req.connection.remoteAddress;
  const allowed = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

  if (allowed.includes(clientIP)) {
    next();
  } else {
    res.status(403).json({ error: "Forbidden: Access denied from your IP." });
  }
});

// ============================================================
// Middleware Layer 2: CORS
// ============================================================
// Restrict cross-origin access to the local development origin only.

app.use(
  cors({
    origin: `http://localhost:${PORT}`,
  })
);

// ============================================================
// Middleware Layer 3: Rate Limiting
// ============================================================
// Limit each IP to 10 requests per 1 minute window.

const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10, // 10 requests per window
  message: {
    error: "Too many requests. Please try again after 1 minute.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// ============================================================
// Middleware: Bearer Token Authentication (route-level)
// ============================================================
// Protects the /api/oil-prices endpoint.
// Expects header: Authorization: Bearer <token>

function bearerAuth(req, res, next) {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Bearer token is required." });
  }

  const token = authHeader.split(" ")[1];

  if (token !== BEARER_TOKEN) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Invalid Bearer token." });
  }

  next();
}

// ============================================================
// Middleware: Basic Auth (route-level)
// ============================================================
// Protects the /dashboard endpoint.
// Uses HTTP Basic Authentication via browser prompt.

function basicAuth(req, res, next) {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Basic ")) {
    res.set("WWW-Authenticate", 'Basic realm="Dashboard"');
    return res.status(401).send("Authentication required.");
  }

  const base64Credentials = authHeader.split(" ")[1];
  const credentials = Buffer.from(base64Credentials, "base64").toString(
    "utf-8"
  );
  const [username, password] = credentials.split(":");

  if (username === BASIC_AUTH_USER && password === BASIC_AUTH_PASS) {
    next();
  } else {
    res.set("WWW-Authenticate", 'Basic realm="Dashboard"');
    return res.status(401).send("Invalid credentials.");
  }
}

// ============================================================
// Routes
// ============================================================

// GET /api/oil-prices — Protected by Bearer Token
app.get("/api/oil-prices", bearerAuth, (req, res) => {
  res.json(oilPriceData);
});

// GET /dashboard — Protected by Basic Auth, serves an HTML page
app.get("/dashboard", basicAuth, (req, res) => {
  const rows = oilPriceData.data
    .map(
      (item) => `
      <tr>
        <td>${item.symbol}</td>
        <td>${item.name}</td>
        <td>$${item.price.toFixed(2)}</td>
        <td style="color: ${item.change >= 0 ? "green" : "red"}">
          ${item.change >= 0 ? "+" : ""}${item.change.toFixed(2)}
        </td>
      </tr>`
    )
    .join("");

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Oil Price Dashboard</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 40px; background: #f4f4f4; }
      h1 { color: #333; }
      table { border-collapse: collapse; width: 100%; max-width: 700px; background: #fff; }
      th, td { border: 1px solid #ddd; padding: 12px 16px; text-align: left; }
      th { background-color: #2c3e50; color: #fff; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .info { color: #777; margin-bottom: 20px; }
      a { color: #e74c3c; text-decoration: none; font-weight: bold; }
      a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <h1>${oilPriceData.market}</h1>
    <p class="info">Last Updated: ${oilPriceData.last_updated} | Currency: ${oilPriceData.currency}</p>
    <table>
      <thead>
        <tr>
          <th>Symbol</th>
          <th>Name</th>
          <th>Price</th>
          <th>Change</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <br />
    <a href="/logout">Logout</a>
  </body>
  </html>`;

  res.send(html);
});

// GET /logout — Clears the Basic Auth session and shows a logged-out message
app.get("/logout", (req, res) => {
  // Send a 401 to force the browser to clear cached Basic Auth credentials,
  // then display a "Logged Out" message.
  res.set("WWW-Authenticate", 'Basic realm="Dashboard"');
  res.status(401).send(`
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Logged Out</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 40px; background: #f4f4f4; }
      h1 { color: #333; }
      a { color: #2c3e50; text-decoration: none; font-weight: bold; }
      a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <h1>You have been logged out.</h1>
    <p><a href="/dashboard">Return to Dashboard</a></p>
  </body>
  </html>`);
});

// ============================================================
// Start Server
// ============================================================

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Dashboard: http://localhost:${PORT}/dashboard`);
  console.log(`API: http://localhost:${PORT}/api/oil-prices`);
});
