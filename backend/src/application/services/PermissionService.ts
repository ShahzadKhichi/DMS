import { inject, injectable } from 'tsyringe';
import type { Document } from '../../domain/entities/Document';
import type {
  IDocumentRepository,
  IPermissionRepository,
} from '../../domain/repositories';
import type {
  AuthUser,
  EffectivePermission,
  RequestContext,
} from '../../domain/types';
import { RedisService } from '../../infrastructure/cache/RedisService';
import { ForbiddenError, NotFoundError } from '../../shared/errors';
import { AuditService } from './AuditService';

export interface AuthorizedDocument {
  document: Document;
  permission: EffectivePermission;
}

const PERMISSION_CACHE_TTL_SECONDS = 60;

@injectable()
export class PermissionService {
  constructor(
    @inject('IDocumentRepository') private readonly documents: IDocumentRepository,
    @inject('IPermissionRepository') private readonly permissions: IPermissionRepository,
    @inject(RedisService) private readonly redis: RedisService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  /**
   * Effective permission is always resolved server-side. Redis only caches the
   * result for a short TTL; a per-document version key makes revocation
   * immediately effective.
   */
  private async resolve(document: Document, userId: string): Promise<EffectivePermission | null> {
    if (document.isOwner(userId)) {
      return 'owner';
    }

    const version = (await this.redis.get(`permver:${document.id}`)) ?? '0';
    const cacheKey = `perm:${document.id}:${version}:${userId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) {
      return cached === 'none' ? null : (cached as EffectivePermission);
    }

    const permission = await this.permissions.findActive(document.id, userId);
    const effective = permission?.isActive() ? permission.permission : null;
    await this.redis.set(cacheKey, effective ?? 'none', PERMISSION_CACHE_TTL_SECONDS);
    return effective;
  }

  async getEffectivePermission(userId: string, documentId: string): Promise<EffectivePermission | null> {
    const document = await this.documents.findById(documentId);
    if (!document) {
      return null;
    }
    return this.resolve(document, userId);
  }

  async assertRead(
    actor: AuthUser,
    documentId: string,
    context: RequestContext = {},
  ): Promise<AuthorizedDocument> {
    const document = await this.documents.findById(documentId);
    if (!document) {
      throw new NotFoundError('Document not found');
    }
    const permission = await this.resolve(document, actor.id);
    if (!permission) {
      await this.recordDenied(actor, documentId, 'read', context);
      throw new ForbiddenError('You do not have access to this document');
    }
    return { document, permission };
  }

  async assertEdit(
    actor: AuthUser,
    documentId: string,
    context: RequestContext = {},
  ): Promise<AuthorizedDocument> {
    const result = await this.assertRead(actor, documentId, context);
    if (result.permission !== 'owner' && result.permission !== 'editor') {
      await this.recordDenied(actor, documentId, 'edit', context);
      throw new ForbiddenError('You do not have permission to modify this document');
    }
    return result;
  }

  async assertOwner(
    actor: AuthUser,
    documentId: string,
    context: RequestContext = {},
  ): Promise<AuthorizedDocument> {
    const result = await this.assertRead(actor, documentId, context);
    if (result.permission !== 'owner') {
      await this.recordDenied(actor, documentId, 'manage', context);
      throw new ForbiddenError('Only the document owner can perform this action');
    }
    return result;
  }

  async invalidateDocument(documentId: string): Promise<void> {
    await this.redis.incr(`permver:${documentId}`);
  }

  private async recordDenied(
    actor: AuthUser,
    documentId: string,
    required: string,
    context: RequestContext,
  ): Promise<void> {
    await this.audit.record('document.access_denied', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'document',
      targetId: documentId,
      metadata: { required, userId: actor.id },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }
}
