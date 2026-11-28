import { randomUUID } from 'crypto';
import path from 'path';
import { inject, injectable } from 'tsyringe';
import { MAX_FILE_SIZE_BYTES } from '../../config/env';
import { Document } from '../../domain/entities/Document';
import type {
  IDocumentRepository,
  IPermissionRepository,
  IUserRepository,
} from '../../domain/repositories';
import type {
  AuthUser,
  EffectivePermission,
  IntegrityStatus,
  RequestContext,
} from '../../domain/types';
import { CryptoService } from '../../infrastructure/crypto/CryptoService';
import { QueueService } from '../../infrastructure/queue/QueueService';
import { LocalStorageService } from '../../infrastructure/storage/LocalStorageService';
import {
  BadRequestError,
  IntegrityError,
  NotFoundError,
} from '../../shared/errors';
import { logger } from '../../shared/logger';
import { AuditService } from './AuditService';
import { IntegrityService } from './IntegrityService';
import { PermissionService } from './PermissionService';

const ALLOWED_MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export interface UploadDocumentInput {
  title: string;
  originalFilename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface DocumentDto {
  id: string;
  ownerId: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  version: number;
  integrityStatus: IntegrityStatus;
  effectivePermission: EffectivePermission | null;
  shareExpiresAt: Date | null;
  canEdit: boolean;
  canShare: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toDocumentDto(
  document: Document,
  permission: EffectivePermission | null = null,
  shareExpiresAt: Date | null = null,
): DocumentDto {
  return {
    id: document.id,
    ownerId: document.ownerId,
    title: document.title,
    originalFilename: document.originalFilename,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    sha256: document.sha256,
    version: document.version,
    integrityStatus: document.integrityStatus,
    effectivePermission: permission,
    shareExpiresAt,
    canEdit: permission === 'owner' || permission === 'editor',
    canShare: permission === 'owner',
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

function sanitizeFilename(filename: string): string {
  const base = path.basename(filename).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (base.length > 0 ? base : 'document').slice(0, 255);
}

@injectable()
export class DocumentService {
  constructor(
    @inject('IDocumentRepository') private readonly documents: IDocumentRepository,
    @inject('IPermissionRepository') private readonly permissionRepository: IPermissionRepository,
    @inject('IUserRepository') private readonly users: IUserRepository,
    @inject(PermissionService) private readonly permissions: PermissionService,
    @inject(CryptoService) private readonly crypto: CryptoService,
    @inject(LocalStorageService) private readonly storage: LocalStorageService,
    @inject(QueueService) private readonly queue: QueueService,
    @inject(IntegrityService) private readonly integrity: IntegrityService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  async upload(
    actor: AuthUser,
    input: UploadDocumentInput,
    context: RequestContext,
  ): Promise<DocumentDto> {
    const title = input.title.trim();
    if (!title) {
      throw new BadRequestError('Document title is required');
    }

    const originalFilename = sanitizeFilename(input.originalFilename);
    const extension = path.extname(originalFilename).toLowerCase();
    const expectedMime = ALLOWED_MIME_BY_EXTENSION[extension];

    if (!expectedMime) {
      throw new BadRequestError(
        'Unsupported file type. Allowed: pdf, txt, md, docx, png, jpg',
      );
    }
    if (
      input.mimeType !== expectedMime &&
      input.mimeType !== 'application/octet-stream'
    ) {
      throw new BadRequestError('File content type does not match its extension');
    }
    if (input.buffer.length === 0) {
      throw new BadRequestError('Cannot upload an empty file');
    }
    if (input.buffer.length > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestError('File exceeds the maximum allowed size');
    }

    const owner = await this.users.findById(actor.id);
    if (!owner) {
      throw new NotFoundError('Owner account not found');
    }

    const id = randomUUID();
    const sha256 = this.crypto.sha256(input.buffer);
    const dataKey = this.crypto.generateDataKey();
    const encryptedFile = this.crypto.encryptFile(input.buffer, dataKey);
    const storagePath = await this.storage.save(id, encryptedFile);
    const wrappedKey = this.crypto.wrapKey(dataKey);

    const ownerPrivateKey = this.crypto
      .unwrapKey(owner.encryptedPrivateKey, owner.privateKeyIv, owner.privateKeyTag)
      .toString('utf8');

    const now = new Date();
    const draft = new Document(
      id,
      actor.id,
      title,
      originalFilename,
      expectedMime,
      input.buffer.length,
      sha256,
      storagePath,
      wrappedKey.wrapped,
      wrappedKey.iv,
      wrappedKey.tag,
      '',
      1,
      'unverified',
      false,
      null,
      now,
      now,
    );

    const signature = this.crypto.sign(ownerPrivateKey, this.crypto.documentManifest(draft));
    const document = new Document(
      id,
      actor.id,
      title,
      originalFilename,
      expectedMime,
      input.buffer.length,
      sha256,
      storagePath,
      wrappedKey.wrapped,
      wrappedKey.iv,
      wrappedKey.tag,
      signature,
      1,
      'unverified',
      false,
      null,
      now,
      now,
    );

    await this.documents.create(document);
    await this.audit.record('document.uploaded', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: {
        documentId: document.id,
        title: document.title,
        originalFilename: document.originalFilename,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        sha256: document.sha256,
      },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    try {
      await this.queue.enqueueIntegrityCheck(document.id);
    } catch (error) {
      logger.warn({ err: error, documentId: document.id }, 'Could not enqueue integrity check');
    }

    return toDocumentDto(document, 'owner');
  }

  async list(
    actor: AuthUser,
    scope: 'owned' | 'shared' | 'all',
  ): Promise<DocumentDto[]> {
    const accessible = await this.documents.listForUser(actor.id, scope);
    return accessible.map((entry) =>
      toDocumentDto(entry.document, entry.effectivePermission, entry.shareExpiresAt),
    );
  }

  async get(
    actor: AuthUser,
    documentId: string,
    context: RequestContext,
  ): Promise<DocumentDto> {
    const { document, permission } = await this.permissions.assertRead(
      actor,
      documentId,
      context,
    );
    return toDocumentDto(document, permission);
  }

  async download(
    actor: AuthUser,
    documentId: string,
    context: RequestContext,
  ): Promise<{ document: Document; buffer: Buffer; permission: EffectivePermission }> {
    const { document, permission } = await this.permissions.assertRead(
      actor,
      documentId,
      context,
    );

    const inspection = await this.integrity.inspect(document);
    if (!inspection.ok || !inspection.plaintext) {
      await this.integrity.reportViolation(
        document,
        inspection.reason ?? 'DECRYPTION_FAILED',
        'download',
      );
      throw new IntegrityError(
        'Document integrity verification failed. Download blocked and incident logged.',
      );
    }

    if (document.integrityStatus !== 'verified') {
      await this.documents.updateIntegrityStatus(document.id, 'verified');
    }

    await this.audit.record('document.downloaded', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: {
        documentId: document.id,
        title: document.title,
        effectivePermission: permission,
        sha256: document.sha256,
      },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return { document, buffer: inspection.plaintext, permission };
  }

  async update(
    actor: AuthUser,
    documentId: string,
    input: { title: string },
    context: RequestContext,
  ): Promise<DocumentDto> {
    const { document, permission } = await this.permissions.assertEdit(
      actor,
      documentId,
      context,
    );

    const title = input.title.trim();
    if (!title) {
      throw new BadRequestError('Document title is required');
    }

    await this.documents.updateTitle(document.id, title);
    await this.audit.record('document.updated', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: { documentId: document.id, title },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    const updated = await this.documents.findById(document.id);
    if (!updated) {
      throw new NotFoundError('Document not found');
    }
    return toDocumentDto(updated, permission);
  }

  async remove(actor: AuthUser, documentId: string, context: RequestContext): Promise<void> {
    const { document } = await this.permissions.assertOwner(actor, documentId, context);

    await this.documents.softDelete(document.id);
    await this.permissionRepository.revokeAllForDocument(document.id);
    await this.audit.record('document.deleted', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: { documentId: document.id, title: document.title },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    try {
      await this.storage.remove(document.storagePath);
    } catch (error) {
      logger.warn({ err: error, documentId: document.id }, 'Could not remove ciphertext file');
    }

    await this.permissions.invalidateDocument(document.id);
  }

  async verify(
    actor: AuthUser,
    documentId: string,
    context: RequestContext,
  ): Promise<{ ok: boolean; reason: string | null }> {
    await this.permissions.assertRead(actor, documentId, context);
    return this.integrity.verifyDocument(documentId, 'manual');
  }

  async auditTrail(
    actor: AuthUser,
    documentId: string,
    context: RequestContext,
  ) {
    await this.permissions.assertOwner(actor, documentId, context);
    return this.audit.listForDocument(documentId);
  }
}
