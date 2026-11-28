import { inject, injectable } from 'tsyringe';
import type {
  AuditFilters,
  AuditRecord,
  IAuditRepository,
  IDocumentRepository,
  IPermissionRepository,
  IRefreshTokenRepository,
  IUserRepository,
} from '../../domain/repositories';
import type {
  AuthUser,
  Paginated,
  RequestContext,
} from '../../domain/types';
import { BadRequestError, NotFoundError } from '../../shared/errors';
import { AuditService, type AuditChainVerification } from './AuditService';

export interface AdminUserDto {
  id: string;
  email: string;
  username: string;
  role: string;
  isActive: boolean;
  createdAt: Date;
}

export interface AdminStats {
  users: number;
  documents: number;
  activeShares: number;
  auditEvents: number;
}

@injectable()
export class AdminService {
  constructor(
    @inject('IUserRepository') private readonly users: IUserRepository,
    @inject('IDocumentRepository') private readonly documents: IDocumentRepository,
    @inject('IPermissionRepository') private readonly permissions: IPermissionRepository,
    @inject('IRefreshTokenRepository') private readonly refreshTokens: IRefreshTokenRepository,
    @inject('IAuditRepository') private readonly auditRepository: IAuditRepository,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  async listUsers(page: number, pageSize: number): Promise<Paginated<AdminUserDto>> {
    const [items, total] = await Promise.all([
      this.users.list(page, pageSize),
      this.users.count(),
    ]);
    return {
      items: items.map((user) => ({
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async setUserActive(
    actor: AuthUser,
    userId: string,
    isActive: boolean,
    context: RequestContext,
  ): Promise<void> {
    if (userId === actor.id) {
      throw new BadRequestError('Administrators cannot deactivate their own account');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    await this.users.setActive(user.id, isActive);
    if (!isActive) {
      await this.refreshTokens.revokeAllForUser(user.id);
    }

    await this.audit.record('admin.user_status_changed', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'user',
      targetId: user.id,
      metadata: { userId: user.id, isActive },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }

  listAudit(filters: AuditFilters): Promise<Paginated<AuditRecord>> {
    return this.audit.list(filters);
  }

  async verifyAuditChain(
    actor: AuthUser,
    context: RequestContext,
  ): Promise<AuditChainVerification> {
    const result = await this.audit.verifyChain();
    await this.audit.record('admin.audit_chain_verified', {
      actorId: actor.id,
      actorEmail: actor.email,
      targetType: 'audit_log',
      metadata: {
        valid: result.valid,
        checked: result.checked,
        brokenAtId: result.brokenAtId,
      },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
    return result;
  }

  async stats(): Promise<AdminStats> {
    const [users, documents, activeShares, auditEvents] = await Promise.all([
      this.users.count(),
      this.documents.countAll(),
      this.permissions.countActive(),
      this.auditRepository.count(),
    ]);
    return { users, documents, activeShares, auditEvents };
  }
}
