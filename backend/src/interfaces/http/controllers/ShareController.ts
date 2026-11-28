import type { Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import {
  documentIdParamsSchema,
  shareParamsSchema,
  shareSchema,
} from '../../../application/dto/schemas';
import { IdempotencyService } from '../../../application/services/IdempotencyService';
import { ShareService } from '../../../application/services/ShareService';
import { asyncHandler } from '../../../shared/asyncHandler';
import { UnauthorizedError } from '../../../shared/errors';
import { sha256Hex } from '../../../shared/hash';
import { getRequestContext } from '../requestContext';
import { parseWithSchema } from '../validate';

@injectable()
export class ShareController {
  constructor(
    @inject(ShareService) private readonly shares: ShareService,
    @inject(IdempotencyService) private readonly idempotency: IdempotencyService,
  ) {}

  create = asyncHandler(async (req: Request, res: Response) => {
    const actor = req.user;
    if (!actor) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const input = parseWithSchema(shareSchema, req.body);
    const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
    const requestHash = sha256Hex(
      JSON.stringify({
        documentId: params.id,
        granteeEmail: input.granteeEmail.toLowerCase(),
        permission: input.permission,
        expiresAt: input.expiresAt ?? null,
      }),
    );

    const result = await this.idempotency.run(
      actor.id,
      idempotencyKey,
      requestHash,
      async () => {
        const share = await this.shares.createShare(
          actor,
          params.id,
          {
            granteeEmail: input.granteeEmail,
            permission: input.permission,
            expiresAt: input.expiresAt ?? null,
          },
          getRequestContext(req),
        );
        return { statusCode: 201, body: { share } };
      },
    );

    if (result.replayed) {
      res.setHeader('Idempotent-Replayed', 'true');
    }
    res.status(result.statusCode).json(result.body);
  });

  list = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const shares = await this.shares.listShares(
      req.user,
      params.id,
      getRequestContext(req),
    );
    res.json({ shares });
  });

  revoke = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(shareParamsSchema, req.params);
    await this.shares.revokeShare(
      req.user,
      params.id,
      params.shareId,
      getRequestContext(req),
    );
    res.status(204).send();
  });

  listSharedWithMe = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const documents = await this.shares.listSharedWithMe(req.user.id);
    res.json({ documents });
  });
}
