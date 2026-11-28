import type { Request } from 'express';
import type { RequestContext } from '../../domain/types';

export function getRequestContext(req: Request): RequestContext {
  return {
    ip: req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
    requestId: req.id !== undefined && req.id !== null ? String(req.id) : null,
  };
}
