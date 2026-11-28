import { randomUUID } from 'crypto';
import { inject, injectable } from 'tsyringe';
import { DocumentPermission } from '../../domain/entities/DocumentPermission';
import type {
  IDocumentRepository,
  IPermissionRepository,
  IUserRepository,
} from '../../domain/repositories';
import type {
  AuthUser,
  EffectivePermission,
  PermissionLevel,
  RequestContext,
} from '../../domain/types';
import { SocketService } from '../../infrastructure/websocket/SocketService';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import { AuditService } from './AuditService';
import { toDocumentDto, type DocumentDto } from './DocumentService';
import { PermissionService } from './PermissionService';

export interface CreateShareInput {
  granteeEmail: string;
  permission: PermissionLevel;
  expiresAt?: string | null;
}

export interface ShareDto {
  id: string;
  documentId: string;
  grantee: { id: string; email: string; username: string };
  permission: PermissionLevel;
  status: 'active' | 'revoked' | 'expired';
  expiresAt: Date | null;
  createdAt: Date;
}

function shareStatus(permission: DocumentPermission): ShareDto['status'] {
  if (permission.revokedAt !== null) {
    return 'revoked';
  }
  if (permission.expiresAt !== null && permission.expiresAt.getTime() <= Date.now()) {
    return 'expired';
  }
  return 'active';
}

@injectable()
export class ShareService {
  constructor(
    @inject('IDocumentRepository') private readonly documents: IDocumentRepository,
    @inject('IPermissionRepository') private readonly permissions: IPermissionRepository,
    @inject('IUserRepository') private readonly users: IUserRepository,
    @inject(PermissionService) private readonly permissionService: PermissionService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(SocketService) private readonly socket: SocketService,
  ) {}

  async createShare(
    actor: AuthUser,
    documentId: string,
    input: CreateShareInput,
    context: RequestContext,
  ): Promise<ShareDto> {
    const { document } = await this.permissionService.assertOwner(
      actor,
      documentId,
      context,
    );

    const grantee = await this.users.findByEmail(input.granteeEmail.trim().toLowerCase());
    if (!grantee || !grantee.isActive) {
      throw new NotFoundError('No active user with that email');
    }
    if (grantee.id === actor.id) {
      throw new BadRequestError('You already own this document');
    }

    let expiresAt: Date | null = null;
    if (input.expiresAt) {
      expiresAt = new Date(input.expiresAt);
      if (Number.isNaN(expiresAt.getTime())) {
        throw new BadRequestError('Invalid expiry date');
      }
      if (expiresAt.getTime() <= Date.now()) {
        throw new BadRequestError('Expiry date must be in the future');
      }
    }

    const permission = await this.permissions.upsert(
      new DocumentPermission(
        randomUUID(),
        document.id,
        grantee.id,
        input.permission,
        actor.id,
        expiresAt,
        null,
        new Date(),
      ),
    );

    await this.permissionService.invalidateDocument(document.id);
    await this.audit.record('document.shared', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: {
        documentId: document.id,
        granteeId: grantee.id,
        granteeEmail: grantee.email,
        permission: input.permission,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
      },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    this.socket.notifyUser(grantee.id, 'document.shared', {
      documentId: document.id,
      title: document.title,
      permission: input.permission,
      sharedBy: actor.username,
    });

    return {
      id: permission.id,
      documentId: permission.documentId,
      grantee: { id: grantee.id, email: grantee.email, username: grantee.username },
      permission: permission.permission,
      status: shareStatus(permission),
      expiresAt: permission.expiresAt,
      createdAt: permission.createdAt,
    };
  }

  async listShares(
    actor: AuthUser,
    documentId: string,
    context: RequestContext,
  ): Promise<ShareDto[]> {
    await this.permissionService.assertOwner(actor, documentId, context);
    const rows = await this.permissions.listByDocument(documentId);
    return rows.map(({ permission, grantee }) => ({
      id: permission.id,
      documentId: permission.documentId,
      grantee,
      permission: permission.permission,
      status: shareStatus(permission),
      expiresAt: permission.expiresAt,
      createdAt: permission.createdAt,
    }));
  }

  async revokeShare(
    actor: AuthUser,
    documentId: string,
    shareId: string,
    context: RequestContext,
  ): Promise<void> {
    const document = await this.documents.findById(documentId);
    if (!document) {
      throw new NotFoundError('Document not found');
    }

    const permission = await this.permissions.findById(shareId);
    if (!permission || permission.documentId !== documentId) {
      throw new NotFoundError('Share not found');
    }

    const isOwner = document.isOwner(actor.id);
    const isGrantee = permission.granteeId === actor.id;
    if (!isOwner && !isGrantee) {
      throw new ForbiddenError('Only the document owner or the grantee can revoke this share');
    }

    await this.permissions.revoke(permission.id);
    await this.permissionService.invalidateDocument(document.id);

    await this.audit.record('document.share_revoked', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: document.id,
      metadata: {
        documentId: document.id,
        granteeId: permission.granteeId,
        shareId: permission.id,
        revokedBy: isOwner ? 'owner' : 'grantee',
      },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    if (permission.granteeId !== actor.id) {
      this.socket.notifyUser(permission.granteeId, 'document.revoked', {
        documentId: document.id,
        title: document.title,
      });
    }
  }

  async listSharedWithMe(userId: string): Promise<DocumentDto[]> {
    const accessible = await this.documents.listForUser(userId, 'shared');
    return accessible.map((entry) =>
      toDocumentDto(entry.document, entry.effectivePermission as EffectivePermission, entry.shareExpiresAt),
    );
  }
}
