import type { DataSource } from 'typeorm';
import { inject, injectable } from 'tsyringe';
import { Document } from '../../../entities/Document';
import type { DocumentAccess, IDocumentRepository } from '../../../domain/repositories';
import type { EffectivePermission, IntegrityStatus } from '../../../types';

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
  constructor(@inject('DataSource') private readonly dataSource: DataSource) {}

  async create(document: Document): Promise<void> {
    await this.dataSource.getRepository(Document).insert(document);
  }

  async findById(id: string): Promise<Document | null> {
    return this.dataSource.getRepository(Document).findOneBy({ id, isDeleted: false });
  }

  async listForUser(
    userId: string,
    scope: 'owned' | 'shared' | 'all',
  ): Promise<DocumentAccess[]> {
    const result = await this.dataSource.query<DocumentRow[]>(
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

    return result.map((row) => ({
      document: mapDocument(row),
      effectivePermission: row.effective_permission ?? 'viewer',
      shareExpiresAt: row.share_expires_at ?? null,
    }));
  }

  async updateTitle(id: string, title: string): Promise<void> {
    await this.dataSource.getRepository(Document).update(id, { title });
  }

  async updateIntegrityStatus(id: string, status: IntegrityStatus): Promise<void> {
    await this.dataSource.getRepository(Document).update(id, { integrityStatus: status });
  }

  async softDelete(id: string): Promise<void> {
    await this.dataSource.getRepository(Document).update(id, { isDeleted: true, deletedAt: new Date() });
  }

  async countByOwner(ownerId: string): Promise<number> {
    return this.dataSource.getRepository(Document).countBy({ ownerId, isDeleted: false });
  }

  async countAll(): Promise<number> {
    return this.dataSource.getRepository(Document).countBy({ isDeleted: false });
  }
}
