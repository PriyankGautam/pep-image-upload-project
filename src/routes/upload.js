/**
 * upload.js — POST /upload Route Handler
 *
 * Accepts a multipart/form-data image upload, validates the file,
 * optionally resizes it with sharp, uploads it to S3, and returns
 * the public URL along with metadata.
 */

const express = require('express');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');
const upload = require('../middleware/multerConfig');
const { uploadToS3 } = require('../services/s3Service');
const { validateFile } = require('../utils/fileValidator');

const router = express.Router();

// Maximum width for image resizing (preserves aspect ratio)
const MAX_WIDTH = 1200;

/**
 * POST /upload
 *
 * Flow:
 *   1. Multer parses the multipart body and extracts the "image" field
 *   2. File is validated (mimetype + extension + size)
 *   3. Image is resized to max 1200px width using sharp
 *   4. A unique filename is generated with UUID
 *   5. The processed buffer is uploaded to S3
 *   6. The public URL and metadata are returned
 */
router.post('/', upload.single('image'), async (req, res, next) => {
  try {
    // -----------------------------------------------------------------------
    // Step 1: Check that a file was actually provided
    // -----------------------------------------------------------------------
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded. Please send a file with the field name "image".',
      });
    }

    // -----------------------------------------------------------------------
    // Step 2: Run additional validation (mimetype + extension + size)
    // -----------------------------------------------------------------------
    const validation = validateFile(req.file);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.message });
    }

    // -----------------------------------------------------------------------
    // Step 3: Resize the image with sharp (max 1200px width, keep aspect ratio)
    // -----------------------------------------------------------------------
    let processedBuffer;
    try {
      processedBuffer = await sharp(req.file.buffer)
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .toBuffer();
    } catch (sharpError) {
      console.error('Sharp processing error:', sharpError.message);
      return res.status(400).json({
        error: 'Failed to process image. The file may be corrupted.',
      });
    }

    // -----------------------------------------------------------------------
    // Step 4: Generate a unique filename — {uuid}.{originalExtension}
    // -----------------------------------------------------------------------
    const originalExt = path.extname(req.file.originalname).toLowerCase();
    const uniqueFilename = `${uuidv4()}${originalExt}`;

    // -----------------------------------------------------------------------
    // Step 5: Upload the processed image to S3
    // -----------------------------------------------------------------------
    const publicUrl = await uploadToS3(processedBuffer, uniqueFilename, req.file.mimetype);

    // -----------------------------------------------------------------------
    // Step 6: Return success response with metadata
    // -----------------------------------------------------------------------
    return res.status(200).json({
      url: publicUrl,
      filename: uniqueFilename,
      size: processedBuffer.length,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      instance: `PORT ${process.env.PORT || 3001}`,
    });
  } catch (error) {
    // Pass unexpected errors to the global error handler
    return next(error);
  }
});

module.exports = router;
