import type { DataSource } from 'typeorm';
import { inject, injectable } from 'tsyringe';
import { DocumentPermission } from '../../../entities/DocumentPermission';
import type { IPermissionRepository, PermissionWithGrantee } from '../../../domain/repositories';
import type { PermissionLevel } from '../../../types';

interface PermissionRow {
  id: string;
  document_id: string;
  grantee_id: string;
  permission: PermissionLevel;
  granted_by: string;
  expires_at: Date | null;
  revoked_at: Date | null;
  created_at: Date;
  grantee_email?: string;
  grantee_username?: string;
}

function mapPermission(row: PermissionRow): DocumentPermission {
  return new DocumentPermission(
    row.id,
    row.document_id,
    row.grantee_id,
    row.permission,
    row.granted_by,
    row.expires_at,
    row.revoked_at,
    row.created_at,
  );
}

@injectable()
export class PostgresPermissionRepository implements IPermissionRepository {
  constructor(@inject('DataSource') private readonly dataSource: DataSource) {}

  async upsert(permission: DocumentPermission): Promise<DocumentPermission> {
    const result = await this.dataSource.query<PermissionRow[]>(
      `INSERT INTO document_permissions
        (id, document_id, grantee_id, permission, granted_by, expires_at, revoked_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,NULL,now())
       ON CONFLICT (document_id, grantee_id) DO UPDATE
         SET permission = EXCLUDED.permission,
             expires_at = EXCLUDED.expires_at,
             revoked_at = NULL,
             granted_by = EXCLUDED.granted_by,
             created_at = now()
       RETURNING *`,
      [
        permission.id,
        permission.documentId,
        permission.granteeId,
        permission.permission,
        permission.grantedBy,
        permission.expiresAt,
      ],
    );
    return mapPermission(result[0]);
  }

  async findById(id: string): Promise<DocumentPermission | null> {
    return this.dataSource.getRepository(DocumentPermission).findOneBy({ id });
  }

  async findActive(documentId: string, granteeId: string): Promise<DocumentPermission | null> {
    const result = await this.dataSource.query<PermissionRow[]>(
      `SELECT * FROM document_permissions
       WHERE document_id = $1 AND grantee_id = $2
         AND revoked_at IS NULL
         AND (expires_at IS NULL OR expires_at > now())
       ORDER BY created_at DESC
       LIMIT 1`,
      [documentId, granteeId],
    );
    return result[0] ? mapPermission(result[0]) : null;
  }

  async listByDocument(documentId: string): Promise<PermissionWithGrantee[]> {
    const result = await this.dataSource.query<PermissionRow[]>(
      `SELECT p.*, u.email AS grantee_email, u.username AS grantee_username
       FROM document_permissions p
       JOIN users u ON u.id = p.grantee_id
       WHERE p.document_id = $1
       ORDER BY p.created_at DESC`,
      [documentId],
    );
    return result.map((row) => ({
      permission: mapPermission(row),
      grantee: {
        id: row.grantee_id,
        email: row.grantee_email ?? '',
        username: row.grantee_username ?? '',
      },
    }));
  }

  async revoke(id: string): Promise<void> {
    await this.dataSource.getRepository(DocumentPermission)
      .createQueryBuilder()
      .update()
      .set({ revokedAt: new Date() })
      .where('id = :id AND revoked_at IS NULL', { id })
      .execute();
  }

  async revokeAllForDocument(documentId: string): Promise<void> {
    await this.dataSource.getRepository(DocumentPermission)
      .createQueryBuilder()
      .update()
      .set({ revokedAt: new Date() })
      .where('document_id = :documentId AND revoked_at IS NULL', { documentId })
      .execute();
  }

  async countActive(): Promise<number> {
    return this.dataSource.getRepository(DocumentPermission)
      .createQueryBuilder('permission')
      .where('permission.revokedAt IS NULL')
      .andWhere('(permission.expiresAt IS NULL OR permission.expiresAt > :now)', { now: new Date() })
      .getCount();
  }
}
