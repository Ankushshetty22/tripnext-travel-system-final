// WanderWise Travel System - Core Backend Server
// Pure Node 22+ engine with zero external dependencies
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const url = require('node:url');
const net = require('node:net');

// Initialize database schema and seeds
require('./db/database');

const { handleAuthRoutes } = require('./routes/authRoutes');
const { handleProfileRoutes } = require('./routes/profileRoutes');
const { handleItineraryRoutes } = require('./routes/itineraryRoutes');
const { handleRecommendationRoutes } = require('./routes/recommendationRoutes');
const { handleBookingRoutes } = require('./routes/bookingRoutes');
const { handleFlightRoutes } = require('./routes/flightRoutes');
const { handlePaymentRoutes } = require('./routes/paymentRoutes');
const { handleExpenseRoutes } = require('./routes/expenseRoutes');
const { handleAdminRoutes } = require('./routes/adminRoutes');
const { handleEmailRoutes } = require('./routes/emailRoutes');
const { handleTestRoutes } = require('./routes/testRoutes');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Response helper
function createResponseHelper(res) {
  res.json = (data, statusCode = 200) => {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end(JSON.stringify(data));
  };
  return res;
}

// Serve static files
function serveStatic(req, res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA routing
      const indexFile = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(indexFile, (errIndex, content) => {
        if (errIndex) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('404 Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  createResponseHelper(res);

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400'
    });
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;
  const method = req.method.toUpperCase();

  // Handle API routes
  if (pathname.startsWith('/api/')) {
    let bodyData = '';
    req.on('data', chunk => {
      bodyData += chunk;
      if (bodyData.length > 5 * 1024 * 1024) { // 5MB limit
        res.json({ error: 'Payload Too Large' }, 413);
        req.destroy();
      }
    });

    req.on('end', () => {
      let body = {};
      if (bodyData) {
        try {
          body = JSON.parse(bodyData);
        } catch (e) {
          return res.json({ error: 'Malformed JSON payload.' }, 400);
        }
      }

      try {
        // Dispatch across route handlers
        let handled = handleAuthRoutes(req, res, pathname, method, body);
        if (handled !== null) return;

        handled = handleProfileRoutes(req, res, pathname, method, body);
        if (handled !== null) return;

        handled = handleItineraryRoutes(req, res, pathname, method, body, query);
        if (handled !== null) return;

        handled = handleRecommendationRoutes(req, res, pathname, method, body, query);
        if (handled !== null) return;

        handled = handleBookingRoutes(req, res, pathname, method, body, query);
        if (handled !== null) return;

        handled = handleFlightRoutes(req, res, pathname, method, body, query);
        if (handled !== null && handled !== false) return;

        handled = handlePaymentRoutes(req, res, pathname, method, body, query);
        if (handled !== null && handled !== false) return;

        handled = handleExpenseRoutes(req, res, pathname, method, body, query);
        if (handled !== null) return;

        handled = handleAdminRoutes(req, res, pathname, method, body, query);
        if (handled !== null && handled !== false) return;

        handled = handleEmailRoutes(req, res, pathname, method, body, query);
        if (handled !== null && handled !== false) return;

        handled = handleTestRoutes(req, res, pathname, method);
        if (handled !== null && handled !== false) return;

        // If no route matched
        return res.json({ error: `API endpoint ${method} ${pathname} not found.` }, 404);
      } catch (err) {
        console.error('[SERVER ERROR]', err);
        return res.json({ error: 'Internal Server Error', message: err.message }, 500);
      }
    });
    return;
  }

  // Handle static assets
  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }
  const filePath = path.join(PUBLIC_DIR, safePath);
  serveStatic(req, res, filePath);
});

function getAvailablePort(desiredPort) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        resolve(getAvailablePort(desiredPort + 1));
      } else {
        resolve(desiredPort);
      }
    });
    tester.once('listening', () => {
      tester.close(() => resolve(desiredPort));
    });
    tester.listen(desiredPort);
  });
}

const requestedPort = parseInt(process.env.PORT || 3000, 10);

getAvailablePort(requestedPort).then(port => {
  server.listen(port, () => {
    console.log('================================================================');
    console.log(` TripNext - Smart Travel & Expense Management System (India)`);
    if (port !== requestedPort) {
      console.log(` [PORT NOTE] Port ${requestedPort} was in use; auto-started on http://localhost:${port}`);
    }
    console.log(` Server active and listening at http://localhost:${port}`);
    console.log(` Currency:      Indian Rupees (INR / ₹)`);
    console.log(` Destinations:  12 Handcrafted Destinations (India & Global)`);
    console.log(` Email Inbox:   Real-time in-app delivered email messaging`);
    console.log(` Theme Modes:   Dark Mode & Light Mode with instant toggle`);
    console.log(` Default User:  user@tripnext.com  | Pass: User@123  | Phone: +91 98765 43210`);
    console.log(` Default Admin: admin@tripnext.com | Pass: Admin@123 | Phone: +91 98450 12345`);
    console.log('================================================================');
  });
}).catch(err => {
  console.error('[SERVER BOOT ERROR]', err);
});

server.on('error', (err) => {
  console.error('[SERVER RUNTIME ERROR]', err);
});

module.exports = server;
