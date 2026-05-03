/**
 * fileValidator.js — File Validation Utilities
 *
 * Provides helper functions to validate uploaded files by mimetype and
 * file extension. Used by the upload route as an extra safety layer
 * beyond multer's built-in fileFilter.
 */

const path = require('path');

// Allowed MIME types for image uploads
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'];

// Allowed file extensions (lowercase, with leading dot)
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];

/**
 * Validate that the file's mimetype is an allowed image type.
 *
 * @param {string} mimetype — The MIME type reported by the client (e.g. "image/png")
 * @returns {{ valid: boolean, message?: string }}
 */
const validateMimeType = (mimetype) => {
  if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
    return {
      valid: false,
      message: `Invalid MIME type: ${mimetype}. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`,
    };
  }
  return { valid: true };
};

/**
 * Validate that the file's original extension matches an allowed image extension.
 *
 * @param {string} originalName — The original filename from the client (e.g. "photo.png")
 * @returns {{ valid: boolean, message?: string }}
 */
const validateExtension = (originalName) => {
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      message: `Invalid file extension: ${ext}. Allowed extensions: ${ALLOWED_EXTENSIONS.join(', ')}`,
    };
  }
  return { valid: true };
};

/**
 * Validate file size against the maximum allowed size.
 *
 * @param {number} sizeInBytes — The file size in bytes
 * @param {number} maxSizeInBytes — The maximum allowed size (default: 2 MB)
 * @returns {{ valid: boolean, message?: string }}
 */
const validateFileSize = (sizeInBytes, maxSizeInBytes = 2 * 1024 * 1024) => {
  if (sizeInBytes > maxSizeInBytes) {
    const maxMB = (maxSizeInBytes / (1024 * 1024)).toFixed(1);
    const actualMB = (sizeInBytes / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      message: `File too large: ${actualMB} MB. Maximum allowed size is ${maxMB} MB.`,
    };
  }
  return { valid: true };
};

/**
 * Run all validations on a file object (from multer).
 *
 * @param {object} file — The multer file object (req.file)
 * @returns {{ valid: boolean, message?: string }}
 */
const validateFile = (file) => {
  const mimeCheck = validateMimeType(file.mimetype);
  if (!mimeCheck.valid) {
    return mimeCheck;
  }

  const extCheck = validateExtension(file.originalname);
  if (!extCheck.valid) {
    return extCheck;
  }

  const sizeCheck = validateFileSize(file.size);
  if (!sizeCheck.valid) {
    return sizeCheck;
  }

  return { valid: true };
};

module.exports = {
  validateMimeType,
  validateExtension,
  validateFileSize,
  validateFile,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
};
