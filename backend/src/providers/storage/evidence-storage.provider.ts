export interface UploadEvidenceParams {
  sessionId: string;
  userId: string;
  sequenceNumber: number;
  mediaType: string;
  fileBuffer: Buffer;
  mimeType: string;
  originalName: string;
}

export interface StorageMetadata {
  storageReference: string;
  sizeBytes: number;
  mimeType: string;
}

export interface IEvidenceStorageProvider {
  /**
   * Uploads an evidence chunk and returns the storage reference.
   */
  uploadEvidence(params: UploadEvidenceParams): Promise<StorageMetadata>;

  /**
   * Retrieves an evidence chunk.
   */
  getEvidenceUrl(storageReference: string): Promise<string>;

  /**
   * Deletes an evidence chunk.
   */
  deleteEvidence(storageReference: string): Promise<void>;
}
