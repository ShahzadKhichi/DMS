import type { ErrorRequestHandler, RequestHandler } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      requestId: req.id ?? null,
    },
  });
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const requestId = req.id ?? null;

  if (error instanceof AppError) {
    logger.warn(
      { err: error, requestId, code: error.code, path: req.path },
      'Request rejected',
    );
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? null,
        requestId,
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
        requestId,
      },
    });
    return;
  }

  if (error instanceof MulterError) {
    const isSize = error.code === 'LIMIT_FILE_SIZE';
    res.status(isSize ? 413 : 400).json({
      error: {
        code: isSize ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
        message: isSize ? 'Uploaded file is too large' : error.message,
        requestId,
      },
    });
    return;
  }

  if ((error as { type?: string })?.type === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', requestId },
    });
    return;
  }

  if ((error as { code?: string })?.code === '23505') {
    res.status(409).json({
      error: { code: 'CONFLICT', message: 'Resource already exists', requestId },
    });
    return;
  }

  logger.error({ err: error, requestId, path: req.path }, 'Unhandled request error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      requestId,
    },
  });
};
