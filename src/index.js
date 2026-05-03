/**
 * index.js — Application Entry Point
 *
 * Loads environment variables from .env, reads the PORT, and starts the
 * Express server. This file is the target of `npm start`.
 */

// Load .env before anything else so all modules see the env vars
require('dotenv').config();

const app = require('./server');

const PORT = process.env.PORT || 3001;

/**
 * Start the HTTP server and log which port this instance is running on.
 * The port is important for verifying NGINX round-robin load balancing.
 */
const server = app.listen(PORT, () => {
  console.log(`🚀 Image Upload Server running on port ${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/health`);
  console.log(`   Upload endpoint: POST http://localhost:${PORT}/upload`);
});

module.exports = server;
