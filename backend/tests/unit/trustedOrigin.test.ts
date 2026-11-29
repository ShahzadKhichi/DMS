import type { Request, Response } from 'express';
import { requireTrustedOrigin } from '../../src/middleware/requireTrustedOrigin';
import { env } from '../../src/config';

describe('authentication origin protection', () => {
  it('rejects a browser origin that is not the configured frontend', () => {
    const request = {
      get: (name: string) => name === 'origin' ? 'https://attacker.example' : undefined,
    } as unknown as Request;
    const next = jest.fn();

    requireTrustedOrigin(request, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 403,
      message: 'Cross-origin authenticated requests are not allowed',
    }));
  });

  it('allows the configured frontend and non-browser API clients', () => {
    const nextForBrowser = jest.fn();
    const trustedRequest = {
      get: (name: string) => name === 'origin' ? env.CORS_ORIGIN : undefined,
    } as unknown as Request;
    requireTrustedOrigin(trustedRequest, {} as Response, nextForBrowser);
    expect(nextForBrowser).toHaveBeenCalledWith();

    const nextForApiClient = jest.fn();
    const requestWithoutOrigin = {
      get: () => undefined,
    } as unknown as Request;
    requireTrustedOrigin(requestWithoutOrigin, {} as Response, nextForApiClient);
    expect(nextForApiClient).toHaveBeenCalledWith();
  });
});
