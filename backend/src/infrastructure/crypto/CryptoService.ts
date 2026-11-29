import {
  createCipheriv,
  createDecipheriv,
  generateKeyPairSync,
  randomBytes,
  sign,
  verify,
} from 'crypto';
import { injectable } from 'tsyringe';
import { env } from '../../config';
import type { Document } from '../../entities/Document';
import { canonicalize, sha256Hex } from '../../shared/hash';

export interface EncryptedPayload {
  ciphertext: Buffer;
  iv: string;
  tag: string;
}

export interface SealedSecret {
  ciphertext: string;
  iv: string;
  tag: string;
}

export interface WrappedKey {
  wrapped: string;
  iv: string;
  tag: string;
}

export interface SigningKeyPair {
  publicKey: string;
  privateKey: string;
}

const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;

@injectable()
export class CryptoService {
  private readonly kek: Buffer;

  constructor() {
    this.kek = Buffer.from(env.MASTER_KEY_BASE64, 'base64');
    if (this.kek.length !== 32) {
      throw new Error('MASTER_KEY_BASE64 must decode to exactly 32 bytes');
    }
  }

  generateDataKey(): Buffer {
    return randomBytes(32);
  }

  encrypt(plaintext: Buffer, key: Buffer): EncryptedPayload {
    const iv = randomBytes(GCM_IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return {
      ciphertext,
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
    };
  }

  decrypt(payload: EncryptedPayload, key: Buffer): Buffer {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
    return Buffer.concat([decipher.update(payload.ciphertext), decipher.final()]);
  }

  sealSecret(value: string): SealedSecret {
    const encrypted = this.encrypt(Buffer.from(value, 'utf8'), this.kek);
    return {
      ciphertext: encrypted.ciphertext.toString('base64'),
      iv: encrypted.iv,
      tag: encrypted.tag,
    };
  }

  openSecret(secret: SealedSecret): string {
    return this.decrypt({
      ciphertext: Buffer.from(secret.ciphertext, 'base64'),
      iv: secret.iv,
      tag: secret.tag,
    }, this.kek).toString('utf8');
  }

  /** Envelope encryption: wraps a per-document DEK with the master KEK. */
  wrapKey(key: Buffer): WrappedKey {
    const encrypted = this.encrypt(key, this.kek);
    return {
      wrapped: encrypted.ciphertext.toString('base64'),
      iv: encrypted.iv,
      tag: encrypted.tag,
    };
  }

  unwrapKey(wrapped: string, iv: string, tag: string): Buffer {
    return this.decrypt(
      { ciphertext: Buffer.from(wrapped, 'base64'), iv, tag },
      this.kek,
    );
  }

  /** Encrypted file layout: [12-byte IV][16-byte GCM tag][ciphertext]. */
  encryptFile(plaintext: Buffer, key: Buffer): Buffer {
    const payload = this.encrypt(plaintext, key);
    return Buffer.concat([
      Buffer.from(payload.iv, 'base64'),
      Buffer.from(payload.tag, 'base64'),
      payload.ciphertext,
    ]);
  }

  decryptFile(file: Buffer, key: Buffer): Buffer {
    if (file.length < GCM_IV_BYTES + GCM_TAG_BYTES) {
      throw new Error('Invalid encrypted file: missing IV or authentication tag');
    }
    return this.decrypt(
      {
        iv: file.subarray(0, GCM_IV_BYTES).toString('base64'),
        tag: file.subarray(GCM_IV_BYTES, GCM_IV_BYTES + GCM_TAG_BYTES).toString('base64'),
        ciphertext: file.subarray(GCM_IV_BYTES + GCM_TAG_BYTES),
      },
      key,
    );
  }

  sha256(data: Buffer | string): string {
    return sha256Hex(data);
  }

  generateSigningKeyPair(): SigningKeyPair {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    return {
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    };
  }

  sign(privateKeyPem: string, data: Buffer | string): string {
    const payload = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    return sign(null, payload, privateKeyPem).toString('base64');
  }

  verify(publicKeyPem: string, data: Buffer | string, signatureBase64: string): boolean {
    try {
      const payload = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
      return verify(null, payload, publicKeyPem, Buffer.from(signatureBase64, 'base64'));
    } catch {
      return false;
    }
  }

  documentManifest(document: Document): Buffer {
    return Buffer.from(canonicalize(document.manifest()), 'utf8');
  }
}
