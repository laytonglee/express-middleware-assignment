const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

const app = express();
const PORT = 3000;

// ============================================================
// Configuration
// ============================================================

// JWT configuration
const JWT_SECRET =
  process.env.JWT_SECRET || "dev_jwt_secret_change_in_production";
const JWT_EXPIRES_IN = "1h";

// Users store (username -> password)
const USERS = {
  admin: "password123",
};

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

// Parse JSON bodies and cookies
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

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
  }),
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
// Middleware: JWT Bearer Token Authentication (route-level)
// ============================================================
// Protects the /api/oil-prices endpoint.
// Expects header: Authorization: Bearer <jwt>

function bearerAuth(req, res, next) {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Bearer token is required." });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Invalid or expired token." });
  }
}

// ============================================================
// Middleware: Cookie JWT Authentication (route-level)
// ============================================================
// Protects the /dashboard endpoint.
// Reads JWT from the "token" cookie. Redirects to /login if missing/invalid.

function cookieAuth(req, res, next) {
  const token = req.cookies.token;

  if (!token) {
    return res.redirect("/login");
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.clearCookie("token");
    return res.redirect("/login");
  }
}

// ============================================================
// Routes
// ============================================================

// POST /auth/token — Issue a JWT given valid username + password (API clients)
app.post("/auth/token", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res
      .status(400)
      .json({ error: "Username and password are required." });
  }

  if (!USERS[username] || USERS[username] !== password) {
    return res.status(401).json({ error: "Invalid credentials." });
  }

  const token = jwt.sign({ username }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
  res.json({ token });
});

// GET /api/oil-prices — Protected by JWT Bearer Token
app.get("/api/oil-prices", bearerAuth, (req, res) => {
  res.json(oilPriceData);
});

// GET /login — Shows a login form
app.get("/login", (req, res) => {
  const error = req.query.error
    ? '<p style="color:red;">Invalid username or password.</p>'
    : "";
  res.send(`
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Login</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 40px; background: #f4f4f4; display: flex; justify-content: center; }
      .login-box { background: #fff; padding: 30px 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); width: 320px; }
      h1 { color: #2c3e50; text-align: center; }
      label { display: block; margin-top: 15px; color: #333; font-weight: bold; }
      input { width: 100%; padding: 10px; margin-top: 5px; border: 1px solid #ddd; border-radius: 4px; box-sizing: border-box; }
      button { width: 100%; padding: 12px; margin-top: 20px; background: #2c3e50; color: #fff; border: none; border-radius: 4px; font-size: 16px; cursor: pointer; }
      button:hover { background: #34495e; }
    </style>
  </head>
  <body>
    <div class="login-box">
      <h1>Dashboard Login</h1>
      ${error}
      <form method="POST" action="/login">
        <label for="username">Username</label>
        <input type="text" id="username" name="username" required />
        <label for="password">Password</label>
        <input type="password" id="password" name="password" required />
        <button type="submit">Sign In</button>
      </form>
    </div>
  </body>
  </html>`);
});

// POST /login — Validate credentials, set JWT cookie, redirect to dashboard
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  if (
    !username ||
    !password ||
    !USERS[username] ||
    USERS[username] !== password
  ) {
    return res.redirect("/login?error=1");
  }

  const token = jwt.sign({ username }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  res.cookie("token", token, {
    httpOnly: true,
    maxAge: 60 * 60 * 1000, // 1 hour
  });

  res.redirect("/dashboard");
});

// GET /dashboard — Protected by Cookie JWT, serves an HTML page
app.get("/dashboard", cookieAuth, (req, res) => {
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
      </tr>`,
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

// GET /logout — Clears the JWT cookie and shows logged-out page
app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.send(`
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
