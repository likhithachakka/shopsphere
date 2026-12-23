import { cloudinary } from '../config/integrations';
import { env } from '../config/env';
import { ServiceUnavailableError } from '../utils/errors';

export function getUploadStatus() {
  return {
    configured: env.cloudinaryConfigured,
    folder: env.CLOUDINARY_FOLDER,
    missingVariables: [
      ...(!env.CLOUDINARY_CLOUD_NAME ? ['CLOUDINARY_CLOUD_NAME'] : []),
      ...(!env.CLOUDINARY_API_KEY ? ['CLOUDINARY_API_KEY'] : []),
      ...(!env.CLOUDINARY_API_SECRET ? ['CLOUDINARY_API_SECRET'] : []),
    ],
  };
}

export async function uploadImageToCloudinary(
  buffer: Buffer,
  filename: string,
): Promise<{ url: string; publicId: string }> {
  if (!env.cloudinaryConfigured) {
    throw ServiceUnavailableError(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env to enable uploads, or provide a valid image URL.',
      'CLOUDINARY_NOT_CONFIGURED',
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: env.CLOUDINARY_FOLDER,
        resource_type: 'image',
        public_id: `${Date.now()}-${filename.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`,
        transformation: [{ width: 1200, crop: 'limit' }, { quality: 'auto:good', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          return reject(error ?? new Error('Image upload failed'));
        }
        return resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}
