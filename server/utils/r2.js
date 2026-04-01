const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET_NAME) {
  throw new Error('R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME must be configured.');
}

const resolvedEndpoint = (process.env.R2_ENDPOINT || '').trim()
  || (process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '');

if (!resolvedEndpoint) {
  throw new Error('Either R2_ENDPOINT or R2_ACCOUNT_ID must be configured.');
}

const r2Client = new S3Client({
  region: 'auto',
  endpoint: resolvedEndpoint.replace(/\/$/, ''),
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.R2_BUCKET_NAME;
const PUBLIC_URL = process.env.R2_PUBLIC_URL || '';

/**
 * Upload a file buffer to Cloudflare R2
 * @param {Buffer} fileBuffer - File content
 * @param {string} originalName - Original filename
 * @param {string} mimeType - MIME type
 * @param {string} folder - R2 folder/prefix (e.g., 'mou', 'transcripts')
 * @returns {Promise<{key: string, url: string}>}
 */
const uploadToR2 = async (fileBuffer, originalName, mimeType, folder = 'documents') => {
  const ext = path.extname(originalName).toLowerCase();
  const key = `${folder}/${uuidv4()}${ext}`;

  const upload = new Upload({
    client: r2Client,
    params: {
      Bucket: BUCKET,
      Key: key,
      Body: fileBuffer,
      ContentType: mimeType,
      Metadata: {
        originalName,
        uploadedAt: new Date().toISOString(),
      },
    },
  });

  await upload.done();

  const url = PUBLIC_URL ? `${PUBLIC_URL}/${key}` : key;

  return { key, url };
};

/**
 * Generate a pre-signed URL for private file access (15 min expiry)
 * @param {string} key - R2 object key
 * @param {number} expiresInSeconds
 * @returns {Promise<string>} Signed URL
 */
const getPresignedUrl = async (key, expiresInSeconds = 900) => {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(r2Client, command, { expiresIn: expiresInSeconds });
};

/**
 * Delete a file from R2
 * @param {string} key - R2 object key
 */
const deleteFromR2 = async (key) => {
  const command = new DeleteObjectCommand({ Bucket: BUCKET, Key: key });
  await r2Client.send(command);
};

module.exports = { uploadToR2, getPresignedUrl, deleteFromR2 };
