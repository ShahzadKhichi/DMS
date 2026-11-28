import { Document } from '../../src/domain/entities/Document';
import { DocumentPermission } from '../../src/domain/entities/DocumentPermission';
import type {
  IDocumentRepository,
  IPermissionRepository,
} from '../../src/domain/repositories';
import type { AuthUser } from '../../src/domain/types';
import { PermissionService } from '../../src/application/services/PermissionService';
import type { AuditService } from '../../src/application/services/AuditService';
import type { RedisService } from '../../src/infrastructure/cache/RedisService';
import { ForbiddenError } from '../../src/shared/errors';

const owner: AuthUser = {
  id: 'owner-1',
  email: 'owner@test.local',
  username: 'owner',
  role: 'user',
};
const viewer: AuthUser = {
  id: 'viewer-1',
  email: 'viewer@test.local',
  username: 'viewer',
  role: 'user',
};
const stranger: AuthUser = {
  id: 'stranger-1',
  email: 'stranger@test.local',
  username: 'stranger',
  role: 'user',
};

function makeDocument(): Document {
  return new Document(
    'doc-1',
    owner.id,
    'Report',
    'report.pdf',
    'application/pdf',
    10,
    'hash',
    'file.enc',
    'wrapped',
    'iv',
    'tag',
    'signature',
    1,
    'verified',
    false,
    null,
    new Date(),
    new Date(),
  );
}

function makePermission(overrides: Partial<{
  id: string;
  permission: 'viewer' | 'editor';
  expiresAt: Date | null;
  revokedAt: Date | null;
}> = {}): DocumentPermission {
  return new DocumentPermission(
    overrides.id ?? 'perm-1',
    'doc-1',
    viewer.id,
    overrides.permission ?? 'viewer',
    owner.id,
    overrides.expiresAt ?? null,
    overrides.revokedAt ?? null,
    new Date(),
  );
}

class FakeRedis {
  private readonly store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async incr(key: string): Promise<number> {
    const next = Number(this.store.get(key) ?? 0) + 1;
    this.store.set(key, String(next));
    return next;
  }
}

describe('DocumentPermission entity', () => {
  it('is active when not revoked and not expired', () => {
    expect(makePermission().isActive()).toBe(true);
  });

  it('is inactive when revoked', () => {
    expect(makePermission({ revokedAt: new Date() }).isActive()).toBe(false);
  });

  it('is inactive when its expiry has passed', () => {
    expect(makePermission({ expiresAt: new Date(Date.now() - 1000) }).isActive()).toBe(false);
    expect(makePermission({ expiresAt: new Date(Date.now() + 60_000) }).isActive()).toBe(true);
  });
});

describe('Permission entity - PermissionService authorization', () => {
  let document: Document;
  let permission: DocumentPermission | null;
  let redis: FakeRedis;
  let audit: { record: jest.Mock };
  let service: PermissionService;

  beforeEach(() => {
    document = makeDocument();
    permission = null;
    redis = new FakeRedis();
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    const documents = {
      findById: jest.fn(async (id: string) => (id === document.id ? document : null)),
    } as unknown as IDocumentRepository;

    const permissions = {
      findActive: jest.fn(async () => permission),
    } as unknown as IPermissionRepository;

    service = new PermissionService(
      documents,
      permissions,
      redis as unknown as RedisService,
      audit as unknown as AuditService,
    );
  });

  it('grants full permission to the document owner', async () => {
    await expect(service.getEffectivePermission(owner.id, document.id)).resolves.toBe('owner');
    const result = await service.assertOwner(owner, document.id);
    expect(result.permission).toBe('owner');
  });

  it('returns the granted viewer permission to a grantee', async () => {
    permission = makePermission({ permission: 'viewer' });

    await expect(service.getEffectivePermission(viewer.id, document.id)).resolves.toBe('viewer');
    await expect(service.assertRead(viewer, document.id)).resolves.toMatchObject({
      permission: 'viewer',
    });
    await expect(service.assertEdit(viewer, document.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('denies strangers and records an audit event', async () => {
    await expect(service.assertRead(stranger, document.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect(audit.record).toHaveBeenCalledWith(
      'document.access_denied',
      expect.objectContaining({
        actorId: stranger.id,
        targetId: document.id,
        metadata: expect.objectContaining({ required: 'read' }),
      }),
    );
  });

  it('treats revoked and expired grants as no permission', async () => {
    permission = makePermission({ revokedAt: new Date() });
    await expect(service.getEffectivePermission(viewer.id, document.id)).resolves.toBeNull();

    permission = makePermission({ expiresAt: new Date(Date.now() - 1000) });
    await expect(service.getEffectivePermission(viewer.id, document.id)).resolves.toBeNull();
  });

  it('allows editors to modify documents', async () => {
    permission = makePermission({ permission: 'editor' });
    await expect(service.assertEdit(viewer, document.id)).resolves.toMatchObject({
      permission: 'editor',
    });
  });

  it('invalidates cached grants immediately when the document version changes', async () => {
    permission = makePermission({ permission: 'viewer' });
    await expect(service.getEffectivePermission(viewer.id, document.id)).resolves.toBe('viewer');

    permission = null;
    await service.invalidateDocument(document.id);

    await expect(service.getEffectivePermission(viewer.id, document.id)).resolves.toBeNull();
  });
});
