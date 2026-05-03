# Image Upload Server

A production-grade image upload microservice built with **Node.js**, **Express**, and **AWS S3**. Features load balancing with **NGINX**, image processing with **sharp**, and a complete **CI/CD pipeline** via GitHub Actions.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Setup Steps](#setup-steps)
5. [AWS S3 Setup](#aws-s3-setup)
6. [Running Multiple Instances](#running-multiple-instances)
7. [Docker Setup](#docker-setup)
8. [NGINX Configuration](#nginx-configuration)
9. [GitHub Actions CI](#github-actions-ci)
10. [Sample Request / Response](#sample-request--response)
11. [Testing](#testing)
12. [Project Structure](#project-structure)

---

## Project Overview

This server accepts image uploads (JPEG and PNG, max 2 MB) via a REST API, processes them with **sharp** (resizing to max 1200px width while preserving aspect ratio), generates a unique filename using **UUID**, and uploads the processed image to **AWS S3**. Two server instances run in parallel behind an **NGINX** round-robin load balancer, and each response includes which instance handled the request — proving the load balancer is working correctly.

---

## Architecture

```
                          ┌──────────────────┐
                          │   Client (curl)   │
                          └────────┬─────────┘
                                   │ POST /upload
                                   ▼
                          ┌──────────────────┐
                          │   NGINX (:80)     │
                          │   Load Balancer   │
                          └────────┬─────────┘
                        ┌──────────┴──────────┐
                        │  Round-Robin Split   │
                        ▼                      ▼
               ┌─────────────┐        ┌─────────────┐
               │ Node.js     │        │ Node.js     │
               │ :3001       │        │ :3002       │
               └──────┬──────┘        └──────┬──────┘
                      │                      │
                      ▼                      ▼
               ┌──────────────────────────────────┐
               │          AWS S3 Bucket            │
               │  (public-read, image storage)     │
               └──────────────────────────────────┘
```

**Flow:** Client → NGINX (port 80) → Node.js instance (3001 or 3002) → validate → resize with sharp → upload to S3 → return public URL.

---

## Prerequisites

| Tool         | Version   | Purpose                      |
|-------------|-----------|------------------------------|
| **Node.js** | v18+      | JavaScript runtime           |
| **npm**     | v9+       | Package manager              |
| **NGINX**   | Latest    | Load balancer                |
| **AWS CLI** | Optional  | Managing S3 from terminal    |
| **Docker**  | Optional  | Container-based deployment   |

You also need an **AWS account** with an S3 bucket and IAM credentials.

---

## Setup Steps

### 1. Clone the repository

```bash
git clone https://github.com/your-username/image-upload-server.git
cd image-upload-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in your real values:

```env
PORT=3001
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=your-secret...
S3_BUCKET_NAME=my-image-uploads-bucket
```

---

## AWS S3 Setup

### 1. Create an S3 Bucket

1. Go to [AWS S3 Console](https://s3.console.aws.amazon.com/)
2. Click **Create bucket**
3. Choose a unique bucket name (e.g., `my-image-uploads-2024`)
4. Select your region (must match `AWS_REGION` in `.env`)
5. **Uncheck** "Block all public access" (we need public-read for image URLs)
6. Acknowledge the warning and create the bucket

### 2. Set Bucket Policy

Go to **Permissions** → **Bucket Policy** and add:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR_BUCKET_NAME/*"
    }
  ]
}
```

Replace `YOUR_BUCKET_NAME` with your actual bucket name.

### 3. Create IAM User

1. Go to **IAM Console** → **Users** → **Add user**
2. Attach the `AmazonS3FullAccess` policy (or create a custom policy with only `s3:PutObject`)
3. Generate an **Access Key** and **Secret Key**
4. Add these to your `.env` file

---

## Running Multiple Instances

### Option A: Using npm scripts

**Terminal 1:**
```bash
npm run start:3001
```

**Terminal 2:**
```bash
npm run start:3002
```

**Or run both at once:**
```bash
npm run start:all
```

### Option B: Using environment variables directly

```bash
# Terminal 1
PORT=3001 node src/index.js

# Terminal 2
PORT=3002 node src/index.js
```

Both instances will be available at `http://localhost:3001` and `http://localhost:3002`.

---

## Docker Setup

### Build and run everything with Docker Compose

```bash
# Build and start all services (2 Node.js instances + NGINX)
docker-compose up --build

# Run in background
docker-compose up --build -d

# View logs
docker-compose logs -f

# Stop everything
docker-compose down
```

The services will be available at:
- **NGINX Load Balancer:** `http://localhost:80`
- **Instance 1:** `http://localhost:3001`
- **Instance 2:** `http://localhost:3002`

---

## NGINX Configuration

### Installation

| OS         | Command                                     |
|-----------|---------------------------------------------|
| **Ubuntu** | `sudo apt update && sudo apt install nginx` |
| **macOS**  | `brew install nginx`                        |
| **Windows**| Download from https://nginx.org/en/download.html |

### Setup

1. Copy the config file:
   ```bash
   # Linux / macOS
   sudo cp nginx/nginx.conf /etc/nginx/conf.d/image-upload.conf

   # Windows
   copy nginx\nginx.conf C:\nginx\conf\nginx.conf
   ```

2. Test the configuration:
   ```bash
   nginx -t
   ```

3. Start or reload NGINX:
   ```bash
   # Start
   sudo nginx

   # Reload (after config changes)
   sudo nginx -s reload
   ```

4. Now `http://localhost` (port 80) will round-robin between your two instances.

---

## GitHub Actions CI

The `.github/workflows/ci.yml` pipeline runs automatically on every push and pull request to the `main` branch.

### Pipeline Steps

1. **Checkout** — clone the repository
2. **Setup Node.js 18** — install the correct runtime
3. **Cache node_modules** — speed up subsequent runs
4. **Install dependencies** — `npm ci` for reproducible installs
5. **Lint** — run ESLint; fail if errors found
6. **Test** — run Jest with coverage; fail if tests fail
7. **Success message** — confirm all checks passed

### Viewing Results

Go to your repository on GitHub → **Actions** tab → click the latest workflow run.

---

## Sample Request / Response

### Upload an image with curl

```bash
curl -X POST http://localhost/upload \
  -F "image=@/path/to/photo.png"
```

### Successful response (200)

```json
{
  "url": "https://my-bucket.s3.amazonaws.com/a1b2c3d4-5678-9abc-def0-123456789abc.png",
  "filename": "a1b2c3d4-5678-9abc-def0-123456789abc.png",
  "size": 245678,
  "originalName": "photo.png",
  "mimetype": "image/png",
  "instance": "PORT 3001"
}
```

> **Note:** Send the same request multiple times. The `instance` field will alternate between `PORT 3001` and `PORT 3002`, proving the NGINX load balancer is distributing traffic.

### Error: No file

```bash
curl -X POST http://localhost/upload
```

```json
{
  "error": "No file uploaded. Please send a file with the field name \"image\"."
}
```

### Error: Invalid file type

```json
{
  "error": "Invalid file type: text/plain. Only JPEG and PNG images are allowed."
}
```

### Error: File too large

```json
{
  "error": "File too large. Maximum size is 2 MB."
}
```

### Health check

```bash
curl http://localhost:3001/health
```

```json
{
  "status": "ok",
  "port": "3001",
  "uptime": 123.456,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Testing

### Run all tests with coverage

```bash
npm test
```

### What's tested

| Test Case                    | Expected Result           |
|-----------------------------|---------------------------|
| No file uploaded             | 400 + error message       |
| Non-image file (.txt)        | 400 + error message       |
| File > 2 MB                 | 400 + error message       |
| Valid PNG upload             | 200 + JSON with URL       |
| Valid JPEG upload            | 200 + JSON with URL       |
| Wrong field name             | 400 + error message       |
| S3 upload failure            | 500 + error message       |
| GET /health                 | 200 + health status       |
| Unknown route (404)          | 404 + error message       |

> Tests use **jest.mock** to mock the S3 service and **sharp**, so they never make real AWS calls or process images.

---

## Project Structure

```
image-upload-server/
├── src/
│   ├── server.js              # Express app factory (exported, not started)
│   ├── index.js               # Entry point — loads .env, starts server
│   ├── routes/
│   │   └── upload.js          # POST /upload route handler
│   ├── middleware/
│   │   └── multerConfig.js    # Multer: memory storage, file filter, size limit
│   ├── services/
│   │   └── s3Service.js       # AWS S3 upload logic (SDK v3)
│   └── utils/
│       └── fileValidator.js   # File validation helpers
├── nginx/
│   ├── nginx.conf             # NGINX config for local development
│   └── nginx.docker.conf      # NGINX config for Docker Compose
├── .github/
│   └── workflows/
│       └── ci.yml             # GitHub Actions CI pipeline
├── tests/
│   └── upload.test.js         # Jest + supertest integration tests
├── .env.example               # Environment variable template
├── .eslintrc.json             # ESLint configuration
├── .gitignore                 # Git ignore rules
├── Dockerfile                 # Multi-stage Docker build
├── docker-compose.yml         # Docker Compose for multi-instance setup
├── package.json               # Dependencies and npm scripts
└── README.md                  # This file
```

---

## License

MIT
