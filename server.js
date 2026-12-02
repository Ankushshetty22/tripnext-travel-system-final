// TripNext Travel System - Core Backend Server (Supabase PostgreSQL Edition)
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const url = require('node:url');
const net = require('node:net');

require('./db/supabase');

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

function serveStatic(req, res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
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

    fs.createReadStream(filePath).pipe(res);
  });
}

function handleRequest(req, res) {
  createResponseHelper(res);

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

  if (pathname.startsWith('/api/')) {
    const dispatchApiRequest = async (body) => {
      try {
        const handlers = [
          () => handleAuthRoutes(req, res, pathname, method, body),
          () => handleProfileRoutes(req, res, pathname, method, body),
          () => handleItineraryRoutes(req, res, pathname, method, body, query),
          () => handleRecommendationRoutes(req, res, pathname, method, body, query),
          () => handleBookingRoutes(req, res, pathname, method, body, query),
          () => handleFlightRoutes(req, res, pathname, method, body, query),
          () => handlePaymentRoutes(req, res, pathname, method, body, query),
          () => handleExpenseRoutes(req, res, pathname, method, body, query),
          () => handleAdminRoutes(req, res, pathname, method, body, query),
          () => handleEmailRoutes(req, res, pathname, method, body, query),
          () => handleTestRoutes(req, res, pathname, method)
        ];

        for (const fn of handlers) {
          const handled = await fn();
          if (handled !== null && handled !== false) return;
        }

        return res.json({ error: `API endpoint ${method} ${pathname} not found.` }, 404);
      } catch (err) {
        console.error('[SERVER ERROR]', err);
        return res.json({ error: 'Internal Server Error', message: err.message }, 500);
      }
    };

    if (req.body !== undefined) {
      let body = req.body;
      if (typeof body === 'string' && body) {
        try {
          body = JSON.parse(body);
        } catch (e) {
          return res.json({ error: 'Malformed JSON payload.' }, 400);
        }
      }
      dispatchApiRequest(body || {});
      return;
    }

    let bodyData = '';
    req.on('data', chunk => {
      bodyData += chunk;
      if (bodyData.length > 5 * 1024 * 1024) {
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
      dispatchApiRequest(body);
    });
    return;
  }

  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }
  serveStatic(req, res, path.join(PUBLIC_DIR, safePath));
}

const server = http.createServer(handleRequest);
module.exports = handleRequest;

function getAvailablePort(desiredPort) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', (err) => {
      if (err.code === 'EADDRINUSE') resolve(getAvailablePort(desiredPort + 1));
      else resolve(desiredPort);
    });
    tester.once('listening', () => tester.close(() => resolve(desiredPort)));
    tester.listen(desiredPort);
  });
}

if (require.main === module) {
  (async () => {
    const activePort = await getAvailablePort(Number(PORT));
    server.listen(activePort, () => {
      console.log('\n======================================================');
      console.log('   ✈️  TripNext Travel System (Supabase Cloud Edition)');
      console.log(`   Server URL: http://localhost:${activePort}`);
      console.log('   Database:   Supabase PostgreSQL (@supabase/supabase-js)');
      if (!process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes('YOUR_PROJECT')) {
        console.log('   ⚠️  NOTE: Copy .env.example to .env and add your Supabase credentials!');
      }
      console.log('======================================================\n');
    });
  })();
}
