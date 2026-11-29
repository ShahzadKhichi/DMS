import { CryptoService } from '../../src/infrastructure/crypto/CryptoService';

describe('CryptoService secret envelopes', () => {
  it('encrypts small queue secrets and rejects tampering', () => {
    const crypto = new CryptoService();
    const sealed = crypto.sealSecret('123456');

    expect(JSON.stringify(sealed)).not.toContain('123456');
    expect(crypto.openSecret(sealed)).toBe('123456');
    expect(() => crypto.openSecret({ ...sealed, ciphertext: 'invalid' })).toThrow();
  });
});
