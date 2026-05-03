/**
 * s3Service.js — AWS S3 Upload Service
 *
 * Handles all interaction with Amazon S3 using the AWS SDK v3.
 * Exports a single function: uploadToS3(buffer, filename, mimetype)
 *
 * IMPORTANT: dotenv is loaded here to guarantee env vars are available
 * regardless of how this module is imported.
 */

// Load .env first — this is idempotent, safe to call multiple times
require('dotenv').config();

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

// ---------------------------------------------------------------------------
// Lazy S3 client — initialized on first upload call so that env vars
// from dotenv are guaranteed to be loaded before reading credentials.
// ---------------------------------------------------------------------------
let s3Client = null;

/**
 * Returns the S3Client singleton, creating it on first call.
 * This avoids reading env vars at module-load time when they may not exist yet.
 */
const getS3Client = () => {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
};

/**
 * Upload a file buffer to the configured S3 bucket.
 *
 * @param {Buffer}  buffer   — The file contents in memory
 * @param {string}  filename — The destination key/filename in S3 (e.g. "abc-123.png")
 * @param {string}  mimetype — The MIME type of the file (e.g. "image/png")
 * @returns {Promise<string>} — The public URL of the uploaded object
 */
const uploadToS3 = async (buffer, filename, mimetype) => {
  const bucketName = process.env.S3_BUCKET_NAME;

  // Fail fast with a clear message if the bucket name is missing
  if (!bucketName) {
    throw new Error(
      'S3_BUCKET_NAME is not set. Check your .env file and ensure dotenv is loaded.'
    );
  }

  // Log the bucket being used (helpful for debugging)
  console.log(`Uploading "${filename}" to S3 bucket: "${bucketName}"`);

  // Build the PutObject command
  // NOTE: ACL is NOT set — the bucket uses bucket policies for public access
  // instead of per-object ACLs (ACLs are disabled on this bucket)
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: filename,
    Body: buffer,
    ContentType: mimetype,
  });

  // Execute the upload using the lazily-initialized client
  const client = getS3Client();
  await client.send(command);

  // Construct and return the public S3 URL
  const publicUrl = `https://${bucketName}.s3.amazonaws.com/${filename}`;
  return publicUrl;
};

module.exports = { uploadToS3 };
