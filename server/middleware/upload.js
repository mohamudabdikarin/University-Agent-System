const multer = require('multer');
const { uploadToR2 } = require('../utils/r2');
const { FILE_LIMITS } = require('../config/constants');

// ─── Multer Memory Storage (files held in memory before R2 upload) ────────────
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (FILE_LIMITS.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Invalid file type: ${file.mimetype}. Allowed: PDF, JPEG, PNG, WEBP`
      ),
      false
    );
  }
};

// ─── Multer Instance ─────────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: FILE_LIMITS.MAX_FILE_SIZE_BYTES,
  },
});

// ─── R2 Upload Middleware Factory ────────────────────────────
/**
 * Creates an Express middleware that:
 * 1. Accepts file fields via multer
 * 2. Uploads each file to Cloudflare R2
 * 3. Attaches { url, key } to req.uploadedFiles[fieldName]
 *
 * @param {Array<{name: string, maxCount: number, folder: string}>} fieldConfigs
 */
const uploadFilesToR2 = (fieldConfigs) => {
  const multerFields = fieldConfigs.map(({ name, maxCount }) => ({
    name,
    maxCount: maxCount || 1,
  }));

  const multerMiddleware = upload.fields(multerFields);

  return async (req, res, next) => {
    multerMiddleware(req, res, async (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: `File too large. Maximum size is ${FILE_LIMITS.MAX_FILE_SIZE_MB}MB.`,
          });
        }
        return res.status(400).json({ success: false, message: err.message });
      }

      if (err) {
        return res.status(400).json({ success: false, message: err.message });
      }

      if (!req.files || Object.keys(req.files).length === 0) {
        return next(); // No files — let controller decide if required
      }

      req.uploadedFiles = {};

      try {
        for (const fieldConfig of fieldConfigs) {
          const { name, folder = 'documents' } = fieldConfig;
          const files = req.files[name];

          if (!files || files.length === 0) continue;

          const uploadedList = await Promise.all(
            files.map((file) =>
              uploadToR2(file.buffer, file.originalname, file.mimetype, folder)
            )
          );

          // Single file fields → object; multi-file → array
          req.uploadedFiles[name] =
            uploadedList.length === 1 ? uploadedList[0] : uploadedList;
        }
      } catch (uploadErr) {
        console.error('[R2 Upload Error]', uploadErr);
        return res.status(500).json({
          success: false,
          message: 'File upload failed. Please try again.',
        });
      }

      next();
    });
  };
};

// ─── Pre-configured Field Sets ───────────────────────────────
const uploadAgentDocuments = uploadFilesToR2([
  { name: 'mouDoc', maxCount: 1, folder: 'mou' },
  { name: 'businessCert', maxCount: 1, folder: 'business-certs' },
]);

const uploadSubAgentId = uploadFilesToR2([
  { name: 'idDoc', maxCount: 1, folder: 'sub-agent-ids' },
]);

const uploadTranscripts = uploadFilesToR2([
  { name: 'transcripts', maxCount: 5, folder: 'transcripts' },
]);

const uploadPaymentProof = uploadFilesToR2([
  { name: 'paymentProof', maxCount: 1, folder: 'payment-proofs' },
]);

module.exports = {
  uploadAgentDocuments,
  uploadSubAgentId,
  uploadTranscripts,
  uploadPaymentProof,
  upload,
  uploadFilesToR2,
};
