import { Client } from 'minio';
import dotenv from 'dotenv';
import { existsSync } from 'fs';

// Load .env.local if it exists (for local development), otherwise load .env
if (existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
} else {
  dotenv.config();
}

const minioClient = new Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
});

export const BUCKET_NAME = process.env.MINIO_BUCKET_NAME || 'stackd-media';

// Initialize bucket on startup
(async () => {
  try {
    const exists = await minioClient.bucketExists(BUCKET_NAME);
    if (!exists) {
      await minioClient.makeBucket(BUCKET_NAME, 'us-east-1');
      console.log(`Bucket ${BUCKET_NAME} created successfully`);
    } else {
      console.log(`Bucket ${BUCKET_NAME} already exists`);
    }

    // Always try to set bucket policy for public reads
    // This allows anonymous access to objects in the bucket
    try {
      const bucketPolicy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${BUCKET_NAME}/*`],
          },
        ],
      };

      await minioClient.setBucketPolicy(BUCKET_NAME, JSON.stringify(bucketPolicy));
      console.log(`✅ Bucket ${BUCKET_NAME} set to public read access`);
    } catch (error: any) {
      console.warn('⚠️  Could not set bucket policy automatically:', error?.message || error);
      const publicUrl = process.env.MINIO_PUBLIC_URL || 'http://localhost:9000';
      const consoleUrl = publicUrl.replace(':9000', ':9001').replace('http://', 'https://').replace('https://', 'https://');
      console.warn(`   Please set bucket policy manually via MinIO console at: ${consoleUrl}`);
      console.warn(`   Bucket name: ${BUCKET_NAME}`);
      console.warn('   Policy: Allow public read access (s3:GetObject)');
    }
  } catch (error) {
    console.error('❌ Error initializing MinIO bucket:', error);
  }
})();

export async function uploadFile(
  file: Express.Multer.File,
  folder: 'avatars' | 'posts' | 'messages',
  filename?: string
): Promise<string> {
  const fileExtension = file.originalname.split('.').pop() || 'jpg';
  const uniqueFilename = filename || `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExtension}`;
  const objectName = `${folder}/${uniqueFilename}`;

  await minioClient.putObject(BUCKET_NAME, objectName, file.buffer, file.size, {
    'Content-Type': file.mimetype,
  });

  // Return backend proxy URL instead of direct MinIO URL
  // This ensures images are accessible through the backend
  const backendBaseUrl = process.env.BACKEND_PUBLIC_URL || process.env.PUBLIC_URL || 'http://localhost:3000';
  const publicUrl = `${backendBaseUrl.replace(/\/$/, '')}/api/media/${objectName}`;

  return publicUrl;
}

export async function deleteFile(objectName: string): Promise<void> {
  try {
    await minioClient.removeObject(BUCKET_NAME, objectName);
  } catch (error) {
    console.error('Error deleting file from MinIO:', error);
  }
}

export function extractObjectNameFromUrl(url: string): string | null {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(p => p); // Remove empty strings

    // Handle new backend proxy URL format: /api/media/avatars/file.jpg or /api/media/posts/file.jpg
    if (pathParts.length >= 3 && pathParts[0] === 'api' && pathParts[1] === 'media') {
      const folder = pathParts[2];
      if (folder === 'avatars' || folder === 'posts' || folder === 'messages') {
        const filename = pathParts.slice(3).join('/');
        return filename ? `${folder}/${filename}` : null;
      }
    }

    // Handle old MinIO direct URL format: /stackd-media/avatars/file.jpg
    const bucketIndex = pathParts.indexOf(BUCKET_NAME);
    if (bucketIndex !== -1 && bucketIndex < pathParts.length - 1) {
      return pathParts.slice(bucketIndex + 1).join('/');
    }

    // Also try extracting from path if bucket name is in path
    // Format: /bucket-name/folder/file.ext
    if (pathParts.length >= 2 && pathParts[0] === BUCKET_NAME) {
      return pathParts.slice(1).join('/');
    }

    // If URL doesn't contain bucket name, try to extract from path
    // This handles cases where URL might be malformed
    if (pathParts.length >= 2) {
      // Assume format: /folder/file.ext (where folder is avatars, posts, or messages)
      const folder = pathParts[0];
      if (folder === 'avatars' || folder === 'posts' || folder === 'messages') {
        return pathParts.join('/');
      }
    }

    return null;
  } catch {
    // If URL parsing fails, try to extract from string
    // Format: http://host:port/bucket-name/folder/file.ext
    // Or: http://host:port/api/media/folder/file.ext
    const match = url.match(/\/(api\/media|[\w-]+\/(?:avatars|posts))\/(.+)$/);
    if (match) {
      const folderMatch = url.match(/\/(avatars|posts)\/(.+)$/);
      if (folderMatch) {
        return `${folderMatch[1]}/${folderMatch[2]}`;
      }
    }
    return null;
  }
}

export default minioClient;

