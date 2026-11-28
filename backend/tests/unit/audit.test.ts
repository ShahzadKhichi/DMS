import { AuditService } from '../../src/application/services/AuditService';
import type { AuditRecord, IAuditRepository } from '../../src/domain/repositories';
import type { SocketService } from '../../src/infrastructure/websocket/SocketService';
import {
  auditPayloadFromRecord,
  computeAuditHash,
  GENESIS_HASH,
} from '../../src/shared/hash';

function buildChain(): AuditRecord[] {
  const base = {
    actorId: 'user-1',
    actorEmail: 'user@test.local',
    targetType: 'document',
    targetId: 'doc-1',
    ip: '127.0.0.1',
    userAgent: 'jest',
  };

  const firstCreatedAt = new Date('2026-01-01T00:00:00.000Z');
  const firstBase = {
    ...base,
    eventType: 'document.uploaded',
    metadata: { title: 'Report' },
    createdAt: firstCreatedAt,
  };
  const firstHash = computeAuditHash(GENESIS_HASH, auditPayloadFromRecord({
    ...firstBase,
    prevHash: GENESIS_HASH,
    recordHash: '',
    id: '1',
  } as AuditRecord));

  const first: AuditRecord = {
    id: '1',
    ...firstBase,
    prevHash: GENESIS_HASH,
    recordHash: firstHash,
  };

  const secondBase = {
    ...base,
    eventType: 'document.downloaded',
    metadata: { title: 'Report' },
    createdAt: new Date('2026-01-01T00:01:00.000Z'),
  };
  const secondHash = computeAuditHash(firstHash, auditPayloadFromRecord({
    ...secondBase,
    prevHash: firstHash,
    recordHash: '',
    id: '2',
  } as AuditRecord));

  const second: AuditRecord = {
    id: '2',
    ...secondBase,
    prevHash: firstHash,
    recordHash: secondHash,
  };

  return [first, second];
}

describe('AuditService hash chain', () => {
  it('accepts an intact append-only hash chain', async () => {
    const repository = {
      listAll: jest.fn(async () => buildChain()),
    } as unknown as IAuditRepository;
    const socket = { notifyAdmins: jest.fn() } as unknown as SocketService;

    const service = new AuditService(repository, socket);
    await expect(service.verifyChain()).resolves.toEqual({
      valid: true,
      checked: 2,
      total: 2,
      brokenAtId: null,
    });
  });

  it('detects a modified audit record', async () => {
    const chain = buildChain();
    chain[0] = { ...chain[0], metadata: { title: 'Altered after the fact' } };

    const repository = {
      listAll: jest.fn(async () => chain),
    } as unknown as IAuditRepository;
    const socket = { notifyAdmins: jest.fn() } as unknown as SocketService;

    const service = new AuditService(repository, socket);
    const result = await service.verifyChain();

    expect(result.valid).toBe(false);
    expect(result.brokenAtId).toBe('1');
  });

  it('redacts sensitive metadata before persisting audit records', async () => {
    const append = jest.fn(async (entry) => ({
      id: '1',
      ...entry,
      actorId: entry.actorId ?? null,
      actorEmail: entry.actorEmail ?? null,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ?? {},
      ip: entry.ip ?? null,
      userAgent: entry.userAgent ?? null,
      prevHash: GENESIS_HASH,
      recordHash: 'hash',
      createdAt: new Date(),
    }));
    const repository = { append } as unknown as IAuditRepository;
    const socket = { notifyAdmins: jest.fn() } as unknown as SocketService;

    const service = new AuditService(repository, socket);
    await service.record('auth.login_failed', {
      metadata: { password: 'SuperSecret123', note: 'kept' },
    });

    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { password: '[REDACTED]', note: 'kept' },
      }),
    );
  });
});
