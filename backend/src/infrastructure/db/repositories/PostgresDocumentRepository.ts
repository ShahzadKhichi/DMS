import type { Pool } from 'pg';
import { inject, injectable } from 'tsyringe';
import { Document } from '../../../domain/entities/Document';
import type { DocumentAccess, IDocumentRepository } from '../../../domain/repositories';
import type { EffectivePermission, IntegrityStatus } from '../../../domain/types';

interface DocumentRow {
  id: string;
  owner_id: string;
  title: string;
  original_filename: string;
  mime_type: string;
  size_bytes: string;
  sha256: string;
  storage_path: string;
  wrapped_dek: string;
  dek_iv: string;
  dek_tag: string;
  signature: string;
  version: number;
  integrity_status: IntegrityStatus;
  is_deleted: boolean;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
  effective_permission?: EffectivePermission;
  share_expires_at?: Date | null;
}

function mapDocument(row: DocumentRow): Document {
  return new Document(
    row.id,
    row.owner_id,
    row.title,
    row.original_filename,
    row.mime_type,
    Number(row.size_bytes),
    row.sha256,
    row.storage_path,
    row.wrapped_dek,
    row.dek_iv,
    row.dek_tag,
    row.signature,
    row.version,
    row.integrity_status,
    row.is_deleted,
    row.deleted_at,
    row.created_at,
    row.updated_at,
  );
}

@injectable()
export class PostgresDocumentRepository implements IDocumentRepository {
  constructor(@inject('Pool') private readonly pool: Pool) {}

  async create(document: Document): Promise<void> {
    await this.pool.query(
      `INSERT INTO documents (
        id, owner_id, title, original_filename, mime_type, size_bytes, sha256,
        storage_path, wrapped_dek, dek_iv, dek_tag, signature, version,
        integrity_status, is_deleted, deleted_at, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [
        document.id,
        document.ownerId,
        document.title,
        document.originalFilename,
        document.mimeType,
        document.sizeBytes,
        document.sha256,
        document.storagePath,
        document.wrappedDek,
        document.dekIv,
        document.dekTag,
        document.signature,
        document.version,
        document.integrityStatus,
        document.isDeleted,
        document.deletedAt,
        document.createdAt,
        document.updatedAt,
      ],
    );
  }

  async findById(id: string): Promise<Document | null> {
    const result = await this.pool.query<DocumentRow>(
      'SELECT * FROM documents WHERE id = $1 AND is_deleted = FALSE LIMIT 1',
      [id],
    );
    return result.rows[0] ? mapDocument(result.rows[0]) : null;
  }

  async listForUser(
    userId: string,
    scope: 'owned' | 'shared' | 'all',
  ): Promise<DocumentAccess[]> {
    const result = await this.pool.query<DocumentRow>(
      `SELECT * FROM (
         SELECT d.*, 'owner'::text AS effective_permission, NULL::timestamptz AS share_expires_at
         FROM documents d
         WHERE d.owner_id = $1 AND d.is_deleted = FALSE
         UNION ALL
         SELECT d.*, p.permission AS effective_permission, p.expires_at AS share_expires_at
         FROM documents d
         JOIN document_permissions p ON p.document_id = d.id
         WHERE p.grantee_id = $1
           AND p.revoked_at IS NULL
           AND (p.expires_at IS NULL OR p.expires_at > now())
           AND d.is_deleted = FALSE
       ) AS access
       WHERE $2::text = 'all'
          OR ($2::text = 'owned' AND effective_permission = 'owner')
          OR ($2::text = 'shared' AND effective_permission <> 'owner')
       ORDER BY created_at DESC`,
      [userId, scope],
    );

    return result.rows.map((row) => ({
      document: mapDocument(row),
      effectivePermission: row.effective_permission ?? 'viewer',
      shareExpiresAt: row.share_expires_at ?? null,
    }));
  }

  async updateTitle(id: string, title: string): Promise<void> {
    await this.pool.query(
      'UPDATE documents SET title = $2, updated_at = now() WHERE id = $1',
      [id, title],
    );
  }

  async updateIntegrityStatus(id: string, status: IntegrityStatus): Promise<void> {
    await this.pool.query(
      'UPDATE documents SET integrity_status = $2, updated_at = now() WHERE id = $1',
      [id, status],
    );
  }

  async softDelete(id: string): Promise<void> {
    await this.pool.query(
      'UPDATE documents SET is_deleted = TRUE, deleted_at = now(), updated_at = now() WHERE id = $1',
      [id],
    );
  }

  async countByOwner(ownerId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM documents WHERE owner_id = $1 AND is_deleted = FALSE',
      [ownerId],
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM documents WHERE is_deleted = FALSE',
    );
    return Number(result.rows[0]?.count ?? 0);
  }
}
