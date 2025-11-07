import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';
import minioClient, { extractObjectNameFromUrl, deleteFile } from './storage';

const pool: Pool = createPool();

/**
 * Cleanup orphaned avatars - removes avatar files from MinIO that are no longer referenced in the database
 * This should be run periodically (e.g., via cron job or scheduled task)
 */
export async function cleanupOrphanedAvatars(): Promise<number> {
  try {
    // Get all avatars currently in use
    const [userRows] = await pool.execute(
      'SELECT avatar FROM users WHERE avatar IS NOT NULL AND avatar != ""'
    );
    
    const users = userRows as any[];
    const activeAvatars = new Set<string>();
    
    users.forEach((user: any) => {
      if (user.avatar) {
        const objectName = extractObjectNameFromUrl(user.avatar);
        if (objectName && objectName.startsWith('avatars/')) {
          activeAvatars.add(objectName);
        }
      }
    });

    // List all files in avatars folder
    const objectsList: string[] = [];
    const stream = minioClient.listObjects(process.env.MINIO_BUCKET_NAME || 'stackd-media', 'avatars/', true);
    
    for await (const obj of stream) {
      if (obj.name) {
        objectsList.push(obj.name);
      }
    }

    // Find orphaned avatars (files not in activeAvatars set)
    const orphanedAvatars = objectsList.filter(objName => !activeAvatars.has(objName));
    
    // Delete orphaned avatars
    let deletedCount = 0;
    for (const orphanedAvatar of orphanedAvatars) {
      try {
        await deleteFile(orphanedAvatar);
        deletedCount++;
        console.log(`Deleted orphaned avatar: ${orphanedAvatar}`);
      } catch (error) {
        console.error(`Error deleting orphaned avatar ${orphanedAvatar}:`, error);
      }
    }

    console.log(`Cleanup complete: ${deletedCount} orphaned avatars deleted`);
    return deletedCount;
  } catch (error) {
    console.error('Error during avatar cleanup:', error);
    throw error;
  }
}


