import { IEvidenceStorageProvider, UploadEvidenceParams, StorageMetadata } from './evidence-storage.provider';
import fs from 'fs';
import path from 'path';

export class LocalDiskStorageProvider implements IEvidenceStorageProvider {
  private readonly storageDir: string;

  constructor(storageDir: string = 'uploads/evidence') {
    this.storageDir = path.resolve(process.cwd(), storageDir);
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async uploadEvidence(params: UploadEvidenceParams): Promise<StorageMetadata> {
    const { sessionId, userId, sequenceNumber, mediaType, fileBuffer, mimeType, originalName } = params;
    
    const extension = path.extname(originalName) || (mediaType === 'audio' ? '.webm' : '.mp4');
    const filename = `${sessionId}_${userId}_${mediaType}_${sequenceNumber}_${Date.now()}${extension}`;
    const filePath = path.join(this.storageDir, filename);

    await fs.promises.writeFile(filePath, fileBuffer);

    return {
      storageReference: filePath,
      sizeBytes: fileBuffer.length,
      mimeType
    };
  }

  async getEvidenceUrl(storageReference: string): Promise<string> {
    // In a real local setup, this might return a relative URL path to serve statically
    // For now, returning the raw path or a proxy route.
    return `/api/evidence/stream?path=${encodeURIComponent(storageReference)}`;
  }

  async deleteEvidence(storageReference: string): Promise<void> {
    if (fs.existsSync(storageReference)) {
      await fs.promises.unlink(storageReference);
    }
  }
}
