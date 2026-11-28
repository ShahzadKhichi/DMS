import { inject, injectable } from 'tsyringe';
import type { Document } from '../../domain/entities/Document';
import type {
  IDocumentRepository,
  IUserRepository,
} from '../../domain/repositories';
import { CryptoService } from '../../infrastructure/crypto/CryptoService';
import { LocalStorageService } from '../../infrastructure/storage/LocalStorageService';
import { SocketService } from '../../infrastructure/websocket/SocketService';
import { NotFoundError } from '../../shared/errors';
import { AuditService } from './AuditService';

export type IntegrityFailure =
  | 'HASH_MISMATCH'
  | 'SIGNATURE_INVALID'
  | 'DECRYPTION_FAILED'
  | 'OWNER_MISSING';

export interface IntegrityInspection {
  ok: boolean;
  reason: IntegrityFailure | null;
  plaintext?: Buffer;
}

export type IntegrityTrigger = 'download' | 'manual' | 'scheduled';

@injectable()
export class IntegrityService {
  constructor(
    @inject('IDocumentRepository') private readonly documents: IDocumentRepository,
    @inject('IUserRepository') private readonly users: IUserRepository,
    @inject(CryptoService) private readonly crypto: CryptoService,
    @inject(LocalStorageService) private readonly storage: LocalStorageService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(SocketService) private readonly socket: SocketService,
  ) {}

  /**
   * Verifies the AES-GCM authentication tag, the plaintext SHA-256 digest and
   * the owner's Ed25519 signature over the document manifest.
   */
  async inspect(document: Document): Promise<IntegrityInspection> {
    try {
      const encrypted = await this.storage.read(document.storagePath);
      const dek = this.crypto.unwrapKey(document.wrappedDek, document.dekIv, document.dekTag);
      const plaintext = this.crypto.decryptFile(encrypted, dek);

      const owner = await this.users.findById(document.ownerId);
      if (!owner) {
        return { ok: false, reason: 'OWNER_MISSING' };
      }

      const digest = this.crypto.sha256(plaintext);
      if (digest !== document.sha256) {
        return { ok: false, reason: 'HASH_MISMATCH' };
      }

      const signatureValid = this.crypto.verify(
        owner.publicKey,
        this.crypto.documentManifest(document),
        document.signature,
      );
      if (!signatureValid) {
        return { ok: false, reason: 'SIGNATURE_INVALID' };
      }

      return { ok: true, reason: null, plaintext };
    } catch {
      return { ok: false, reason: 'DECRYPTION_FAILED' };
    }
  }

  async reportViolation(
    document: Document,
    reason: IntegrityFailure,
    trigger: IntegrityTrigger,
  ): Promise<void> {
    await this.documents.updateIntegrityStatus(document.id, 'tampered');

    await this.audit.record('document.integrity_violation', {
      actorId: null,
      actorEmail: 'system',
      targetType: 'document',
      targetId: document.id,
      metadata: {
        documentId: document.id,
        ownerId: document.ownerId,
        reason,
        trigger,
      },
    });

    const alert = {
      documentId: document.id,
      title: document.title,
      reason,
      trigger,
      detectedAt: new Date().toISOString(),
    };
    this.socket.notifyAdmins('document.integrity_alert', alert);
    this.socket.notifyUser(document.ownerId, 'document.integrity_alert', alert);
  }

  async verifyDocument(
    documentId: string,
    trigger: IntegrityTrigger,
  ): Promise<{ ok: boolean; reason: IntegrityFailure | null }> {
    const document = await this.documents.findById(documentId);
    if (!document) {
      throw new NotFoundError('Document not found');
    }

    const inspection = await this.inspect(document);

    if (inspection.ok) {
      if (document.integrityStatus !== 'verified') {
        await this.documents.updateIntegrityStatus(document.id, 'verified');
      }
      if (trigger === 'manual') {
        await this.audit.record('document.integrity_verified', {
          targetType: 'document',
          targetId: document.id,
          metadata: { documentId: document.id, trigger },
        });
      }
      return { ok: true, reason: null };
    }

    await this.reportViolation(document, inspection.reason ?? 'DECRYPTION_FAILED', trigger);
    return { ok: false, reason: inspection.reason };
  }
}
