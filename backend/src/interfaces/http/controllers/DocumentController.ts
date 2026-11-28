import type { Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import {
  documentIdParamsSchema,
  listDocumentsQuerySchema,
  updateDocumentSchema,
  uploadDocumentSchema,
} from '../../../application/dto/schemas';
import { DocumentService } from '../../../application/services/DocumentService';
import { IdempotencyService } from '../../../application/services/IdempotencyService';
import { asyncHandler } from '../../../shared/asyncHandler';
import { BadRequestError, UnauthorizedError } from '../../../shared/errors';
import { sha256Hex } from '../../../shared/hash';
import { getRequestContext } from '../requestContext';
import { parseWithSchema } from '../validate';

@injectable()
export class DocumentController {
  constructor(
    @inject(DocumentService) private readonly documents: DocumentService,
    @inject(IdempotencyService) private readonly idempotency: IdempotencyService,
  ) {}

  upload = asyncHandler(async (req: Request, res: Response) => {
    const actor = req.user;
    if (!actor) {
      throw new UnauthorizedError();
    }
    const file = req.file;
    if (!file) {
      throw new BadRequestError('A file is required in the "file" field');
    }
    const input = parseWithSchema(uploadDocumentSchema, req.body);
    const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
    const requestHash = sha256Hex(
      `${input.title}|${file.originalname}|${file.mimetype}|${sha256Hex(file.buffer)}`,
    );

    const result = await this.idempotency.run(
      actor.id,
      idempotencyKey,
      requestHash,
      async () => {
        const document = await this.documents.upload(
          actor,
          {
            title: input.title,
            originalFilename: file.originalname,
            mimeType: file.mimetype,
            buffer: file.buffer,
          },
          getRequestContext(req),
        );
        return { statusCode: 201, body: { document } };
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
    const query = parseWithSchema(listDocumentsQuerySchema, req.query);
    const documents = await this.documents.list(req.user, query.scope);
    res.json({ documents });
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const document = await this.documents.get(
      req.user,
      params.id,
      getRequestContext(req),
    );
    res.json({ document });
  });

  download = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const result = await this.documents.download(
      req.user,
      params.id,
      getRequestContext(req),
    );

    const safeAsciiName = result.document.originalFilename.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', result.document.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeAsciiName}"; filename*=UTF-8''${encodeURIComponent(result.document.originalFilename)}`,
    );
    res.setHeader('Content-Length', String(result.buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-SHA256', result.document.sha256);
    res.setHeader('X-Integrity-Status', 'verified');
    res.send(result.buffer);
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const input = parseWithSchema(updateDocumentSchema, req.body);
    const document = await this.documents.update(
      req.user,
      params.id,
      input,
      getRequestContext(req),
    );
    res.json({ document });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    await this.documents.remove(req.user, params.id, getRequestContext(req));
    res.status(204).send();
  });

  verify = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const verification = await this.documents.verify(
      req.user,
      params.id,
      getRequestContext(req),
    );
    res.json({ verification });
  });

  auditTrail = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const params = parseWithSchema(documentIdParamsSchema, req.params);
    const items = await this.documents.auditTrail(
      req.user,
      params.id,
      getRequestContext(req),
    );
    res.json({ items });
  });
}
