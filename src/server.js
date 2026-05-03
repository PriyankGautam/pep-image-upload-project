/**
 * server.js — Express Application Factory
 *
 * Creates and configures the Express app with all middleware and routes.
 * Exported (not started here) so it can be imported by both index.js and tests.
 */

const express = require('express');
const cors = require('cors');
const uploadRouter = require('./routes/upload');

const app = express();

// ---------------------------------------------------------------------------
// Global Middleware
// ---------------------------------------------------------------------------

// Enable CORS for all origins (adjust in production as needed)
app.use(cors());

// Parse JSON bodies (for non-file endpoints)
app.use(express.json());

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true }));

// ---------------------------------------------------------------------------
// Health Check Endpoint
// ---------------------------------------------------------------------------

/**
 * GET /health
 * Returns server health info including which port this instance runs on.
 * Useful for load-balancer health probes and quick debugging.
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    port: process.env.PORT || 3001,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

// Image upload route — POST /upload
app.use('/upload', uploadRouter);

// ---------------------------------------------------------------------------
// 404 Handler — catch requests to undefined routes
// ---------------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// ---------------------------------------------------------------------------
// Global Error Handler — catches any unhandled errors from middleware/routes
// ---------------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  // Multer-specific error: file too large
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File too large. Maximum size is 2 MB.' });
  }

  // Multer-specific error: unexpected field name
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Unexpected field. Use "image" as the field name.' });
  }

  // Generic multer / validation errors surfaced via fileFilter
  if (err.message && err.status === 400) {
    return res.status(400).json({ error: err.message });
  }

  // Log unexpected errors for debugging
  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
