import type { IntegrityStatus } from '../types';

export class Document {
  constructor(
    public readonly id: string,
    public readonly ownerId: string,
    public readonly title: string,
    public readonly originalFilename: string,
    public readonly mimeType: string,
    public readonly sizeBytes: number,
    public readonly sha256: string,
    public readonly storagePath: string,
    public readonly wrappedDek: string,
    public readonly dekIv: string,
    public readonly dekTag: string,
    public readonly signature: string,
    public readonly version: number,
    public readonly integrityStatus: IntegrityStatus,
    public readonly isDeleted: boolean,
    public readonly deletedAt: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  isOwner(userId: string): boolean {
    return this.ownerId === userId;
  }

  /**
   * The signed manifest binds the ciphertext-independent properties of a
   * document to the owner's Ed25519 key.
   */
  manifest(): Record<string, unknown> {
    return {
      documentId: this.id,
      ownerId: this.ownerId,
      sha256: this.sha256,
      originalFilename: this.originalFilename,
      sizeBytes: this.sizeBytes,
      version: this.version,
    };
  }
}
