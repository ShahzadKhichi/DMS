import type { Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import {
  auditQuerySchema,
  paginationSchema,
  setUserStatusSchema,
  userIdParamsSchema,
} from '../../../application/dto/schemas';
import { AdminService } from '../../../application/services/AdminService';
import { asyncHandler } from '../../../shared/asyncHandler';
import { UnauthorizedError } from '../../../shared/errors';
import { getRequestContext } from '../requestContext';
import { parseWithSchema } from '../validate';

@injectable()
export class AdminController {
  constructor(@inject(AdminService) private readonly admin: AdminService) {}

  listUsers = asyncHandler(async (req: Request, res: Response) => {
    const query = parseWithSchema(paginationSchema, req.query);
    const result = await this.admin.listUsers(query.page, query.pageSize);
    res.json(result);
  });

  setUserStatus = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(userIdParamsSchema, req.params);
    const body = parseWithSchema(setUserStatusSchema, req.body);
    await this.admin.setUserActive(
      req.user,
      params.id,
      body.isActive,
      getRequestContext(req),
    );
    res.status(204).send();
  });

  listAudit = asyncHandler(async (req: Request, res: Response) => {
    const query = parseWithSchema(auditQuerySchema, req.query);
    const result = await this.admin.listAudit({
      page: query.page,
      pageSize: query.pageSize,
      eventType: query.eventType,
      actorId: query.actorId,
      targetId: query.targetId,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });
    res.json(result);
  });

  verifyAudit = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const verification = await this.admin.verifyAuditChain(
      req.user,
      getRequestContext(req),
    );
    res.json({ verification });
  });

  stats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.admin.stats();
    res.json({ stats });
  });
}
