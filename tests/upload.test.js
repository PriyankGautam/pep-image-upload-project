/**
 * upload.test.js — Integration Tests for POST /upload and GET /health
 *
 * Uses Jest + supertest to test the Express app without starting a real server.
 * The S3 service is mocked so tests never make real AWS calls.
 */

const request = require('supertest');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// Mock the S3 service BEFORE importing the app
// This replaces the real uploadToS3 with a mock that returns a fake URL.
// ---------------------------------------------------------------------------
jest.mock('../src/services/s3Service', () => ({
  uploadToS3: jest.fn().mockResolvedValue('https://test-bucket.s3.amazonaws.com/mock-file.png'),
}));

// Mock sharp to avoid actual image processing in tests
jest.mock('sharp', () => {
  return jest.fn(() => ({
    resize: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(Buffer.from('processed-image-data')),
  }));
});

const app = require('../src/server');
const { uploadToS3 } = require('../src/services/s3Service');

// Set PORT for instance identification in responses
process.env.PORT = '3001';

describe('Image Upload Server', () => {
  // =========================================================================
  // GET /health — Health Check Tests
  // =========================================================================
  describe('GET /health', () => {
    /**
     * Should return 200 with status, port, and uptime fields
     */
    it('should return health status with 200 OK', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('port');
      expect(res.body).toHaveProperty('uptime');
      expect(res.body).toHaveProperty('timestamp');
    });
  });

  // =========================================================================
  // POST /upload — Upload Endpoint Tests
  // =========================================================================
  describe('POST /upload', () => {
    // Reset mocks before each test to ensure clean state
    beforeEach(() => {
      jest.clearAllMocks();
      uploadToS3.mockResolvedValue('https://test-bucket.s3.amazonaws.com/mock-file.png');
    });

    // -----------------------------------------------------------------------
    // Test: No file uploaded
    // -----------------------------------------------------------------------
    it('should return 400 when no file is uploaded', async () => {
      const res = await request(app).post('/upload');

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toMatch(/no file/i);
    });

    // -----------------------------------------------------------------------
    // Test: Non-image file (text file)
    // -----------------------------------------------------------------------
    it('should return 400 when a non-image file is uploaded', async () => {
      const res = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('just some text'), {
          filename: 'document.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toMatch(/invalid file type/i);
    });

    // -----------------------------------------------------------------------
    // Test: File exceeding 2 MB size limit
    // -----------------------------------------------------------------------
    it('should return 400 when file exceeds 2 MB', async () => {
      // Create a buffer slightly over 2 MB
      const largeBuffer = Buffer.alloc(2 * 1024 * 1024 + 1, 'a');

      const res = await request(app)
        .post('/upload')
        .attach('image', largeBuffer, {
          filename: 'large-image.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toMatch(/too large|file size/i);
    });

    // -----------------------------------------------------------------------
    // Test: Valid PNG upload (S3 is mocked)
    // -----------------------------------------------------------------------
    it('should upload a valid PNG and return correct JSON shape', async () => {
      // Create a minimal valid PNG buffer (1x1 pixel)
      const validPngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );

      const res = await request(app)
        .post('/upload')
        .attach('image', validPngBuffer, {
          filename: 'test-image.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      expect(res.body).toHaveProperty('filename');
      expect(res.body).toHaveProperty('size');
      expect(res.body).toHaveProperty('instance');
      expect(res.body.url).toContain('s3.amazonaws.com');
      expect(res.body.filename).toMatch(/\.png$/);
      expect(res.body.instance).toContain('PORT');

      // Verify the S3 service was called exactly once
      expect(uploadToS3).toHaveBeenCalledTimes(1);
    });

    // -----------------------------------------------------------------------
    // Test: Valid JPEG upload (S3 is mocked)
    // -----------------------------------------------------------------------
    it('should upload a valid JPEG and return correct JSON shape', async () => {
      uploadToS3.mockResolvedValue('https://test-bucket.s3.amazonaws.com/mock-file.jpg');

      // Create a minimal valid JPEG buffer
      const validJpegBuffer = Buffer.from(
        '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AKwA//9k=',
        'base64'
      );

      const res = await request(app)
        .post('/upload')
        .attach('image', validJpegBuffer, {
          filename: 'test-photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      expect(res.body.filename).toMatch(/\.jpg$/);
    });

    // -----------------------------------------------------------------------
    // Test: Wrong field name
    // -----------------------------------------------------------------------
    it('should return 400 when file is sent with wrong field name', async () => {
      const validPngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );

      const res = await request(app)
        .post('/upload')
        .attach('photo', validPngBuffer, {
          filename: 'test-image.png',
          contentType: 'image/png',
        });

      // Should get 400 because no file was found under the "image" field
      expect(res.status).toBe(400);
    });

    // -----------------------------------------------------------------------
    // Test: S3 upload failure
    // -----------------------------------------------------------------------
    it('should return 500 when S3 upload fails', async () => {
      uploadToS3.mockRejectedValue(new Error('S3 connection failed'));

      const validPngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );

      const res = await request(app)
        .post('/upload')
        .attach('image', validPngBuffer, {
          filename: 'test-image.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(500);
      expect(res.body).toHaveProperty('error');
    });
  });

  // =========================================================================
  // 404 — Unknown Routes
  // =========================================================================
  describe('Unknown routes', () => {
    it('should return 404 for undefined routes', async () => {
      const res = await request(app).get('/nonexistent');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });
});
