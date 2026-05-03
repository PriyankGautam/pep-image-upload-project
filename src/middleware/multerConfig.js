/**
 * multerConfig.js — File Upload Middleware Configuration
 *
 * Configures multer with:
 *   - Memory storage (buffer only, no disk writes)
 *   - File filter to reject non-image mimetypes
 *   - 2 MB file size limit
 */

const multer = require('multer');

// ---------------------------------------------------------------------------
// Storage: keep the file in memory as a Buffer (req.file.buffer)
// ---------------------------------------------------------------------------
const storage = multer.memoryStorage();

// ---------------------------------------------------------------------------
// File filter: only allow JPEG and PNG images
// ---------------------------------------------------------------------------

/**
 * Checks the mimetype of the incoming file. Rejects anything that isn't
 * image/jpeg or image/png with a descriptive error.
 */
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png'];

  if (allowedMimeTypes.includes(file.mimetype)) {
    // Accept the file
    cb(null, true);
  } else {
    // Reject with a clear error — this is caught by the global error handler
    const error = new Error(
      `Invalid file type: ${file.mimetype}. Only JPEG and PNG images are allowed.`
    );
    error.status = 400;
    cb(error, false);
  }
};

// ---------------------------------------------------------------------------
// Multer instance with all options combined
// ---------------------------------------------------------------------------
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB max
  },
});

module.exports = upload;
