import multer from 'multer';
import { cloudinary, isCloudinaryConfigured } from '@/config/cloudinary';
import { env } from '@/config/env';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf'];

// Buffer files in memory, then stream to Cloudinary in the controller.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported file type'));
  },
});

export interface UploadedImage {
  url: string;
  publicId?: string;
}

/**
 * Upload a single multer file buffer to Cloudinary.
 * Falls back to a data URI in dev when Cloudinary isn't configured (non-persistent).
 */
export function uploadFile(file: Express.Multer.File): Promise<UploadedImage> {
  if (!isCloudinaryConfigured) {
    return Promise.resolve({ url: `data:${file.mimetype};base64,${file.buffer.toString('base64')}` });
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: env.cloudinary.folder, resource_type: 'auto' },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error('Upload failed'));
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(file.buffer);
  });
}

export function uploadFiles(files: Express.Multer.File[]): Promise<UploadedImage[]> {
  return Promise.all(files.map(uploadFile));
}
