import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import type { AuditRecord, Document } from '../../types';
import { DocumentAuditDialog } from '../../pages/DocumentAuditDialog';

vi.mock('../../api/client', () => ({
  api: {
    documentAudit: vi.fn(),
  },
}));

const sampleDocument: Document = {
  id: 'document-123',
  ownerId: 'owner-1',
  title: 'Board minutes',
  originalFilename: 'minutes.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1200,
  sha256: 'document-hash',
  version: 1,
  integrityStatus: 'verified',
  effectivePermission: 'owner',
  shareExpiresAt: null,
  canEdit: true,
  canShare: true,
  createdAt: '2025-01-01T10:00:00.000Z',
  updatedAt: '2025-01-02T10:00:00.000Z',
};

const auditRecord: AuditRecord = {
  id: 'audit-123',
  eventType: 'document.downloaded',
  actorId: 'owner-1',
  actorEmail: 'owner@example.com',
  targetType: 'document',
  targetId: 'document-123',
  metadata: { documentId: 'document-123', access: 'owner' },
  ip: '192.0.2.1',
  userAgent: 'SecureVault test',
  prevHash: 'previous-record-hash',
  recordHash: 'current-record-hash',
  createdAt: '2025-02-03T11:30:00.000Z',
};

describe('DocumentAuditDialog', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('loads and displays document audit events and integrity hashes', async () => {
    vi.mocked(api.documentAudit).mockResolvedValue({ items: [auditRecord] });

    render(<DocumentAuditDialog document={sampleDocument} onClose={vi.fn()} />);

    expect(await screen.findByText('document.downloaded')).toBeInTheDocument();
    expect(api.documentAudit).toHaveBeenCalledWith(sampleDocument.id);
    expect(screen.getByText('owner@example.com')).toBeInTheDocument();
    expect(screen.getByText('current-record-hash')).toBeInTheDocument();
    expect(screen.getByText('previous-record-hash')).toBeInTheDocument();
    expect(screen.getByText(/"access": "owner"/)).toBeInTheDocument();
  });

  it('shows an explicit error when the audit request fails', async () => {
    vi.mocked(api.documentAudit).mockRejectedValue(new Error('Audit history unavailable'));

    render(<DocumentAuditDialog document={sampleDocument} onClose={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Audit history unavailable');
    await waitFor(() => expect(api.documentAudit).toHaveBeenCalledOnce());
  });
});
