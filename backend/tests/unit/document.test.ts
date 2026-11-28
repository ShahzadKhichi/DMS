import { Document } from '../../src/domain/entities/Document';
import { CryptoService } from '../../src/infrastructure/crypto/CryptoService';

function sampleDocument(overrides: Partial<{
  id: string;
  ownerId: string;
  title: string;
  version: number;
}> = {}): Document {
  return new Document(
    overrides.id ?? '11111111-1111-4111-8111-111111111111',
    overrides.ownerId ?? '22222222-2222-4222-8222-222222222222',
    overrides.title ?? 'Quarterly report',
    'report.pdf',
    'application/pdf',
    128,
    'a'.repeat(64),
    'file.enc',
    'wrapped',
    'iv',
    'tag',
    'signature',
    overrides.version ?? 1,
    'unverified',
    false,
    null,
    new Date(),
    new Date(),
  );
}

describe('Document entity', () => {
  it('identifies its owner', () => {
    const document = sampleDocument();

    expect(document.isOwner(document.ownerId)).toBe(true);
    expect(document.isOwner('another-user')).toBe(false);
  });

  it('builds a stable signed manifest without mutable presentation fields', () => {
    const document = sampleDocument({ title: 'Renamed later' });
    const manifest = document.manifest();

    expect(manifest).toEqual({
      documentId: document.id,
      ownerId: document.ownerId,
      sha256: document.sha256,
      originalFilename: 'report.pdf',
      sizeBytes: 128,
      version: 1,
    });
    expect(manifest).not.toHaveProperty('title');
    expect(manifest).not.toHaveProperty('storagePath');
    expect(manifest).not.toHaveProperty('wrappedDek');
  });
});

describe('Document entity - cryptographic protection', () => {
  const crypto = new CryptoService();

  it('round-trips AES-256-GCM authenticated encryption', () => {
    const key = crypto.generateDataKey();
    const plaintext = Buffer.from('confidential document contents');

    const encrypted = crypto.encrypt(plaintext, key);
    const decrypted = crypto.decrypt(encrypted, key);

    expect(decrypted.equals(plaintext)).toBe(true);
    expect(encrypted.ciphertext.equals(plaintext)).toBe(false);
    expect(encrypted.tag).toHaveLength(24);
  });

  it('rejects decryption when the authentication tag is tampered', () => {
    const key = crypto.generateDataKey();
    const encrypted = crypto.encrypt(Buffer.from('secret'), key);
    const tampered = { ...encrypted, tag: Buffer.alloc(16, 1).toString('base64') };

    expect(() => crypto.decrypt(tampered, key)).toThrow();
  });

  it('wraps and unwraps per-document data encryption keys with the master KEK', () => {
    const dek = crypto.generateDataKey();
    const wrapped = crypto.wrapKey(dek);

    expect(wrapped.wrapped).not.toContain(dek.toString('base64'));
    expect(crypto.unwrapKey(wrapped.wrapped, wrapped.iv, wrapped.tag).equals(dek)).toBe(true);
  });

  it('signs and verifies the document manifest with Ed25519', () => {
    const keys = crypto.generateSigningKeyPair();
    const document = sampleDocument();
    const manifest = crypto.documentManifest(document);
    const signature = crypto.sign(keys.privateKey, manifest);

    expect(crypto.verify(keys.publicKey, manifest, signature)).toBe(true);
    expect(crypto.verify(keys.publicKey, Buffer.from('tampered manifest'), signature)).toBe(false);
  });

  it('detects tampering of the encrypted file envelope', () => {
    const key = crypto.generateDataKey();
    const encryptedFile = crypto.encryptFile(Buffer.from('hello secure world'), key);

    expect(crypto.decryptFile(encryptedFile, key).toString()).toBe('hello secure world');

    const tampered = Buffer.from(encryptedFile);
    tampered[tampered.length - 1] ^= 0xff;
    expect(() => crypto.decryptFile(tampered, key)).toThrow();

    const wrongKey = crypto.generateDataKey();
    expect(() => crypto.decryptFile(encryptedFile, wrongKey)).toThrow();
  });

  it('computes the standard SHA-256 test vector', () => {
    expect(crypto.sha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
