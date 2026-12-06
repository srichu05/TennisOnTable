import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;

  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = 'AppError';
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Validation failed',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'record';
      res.status(409).json({
        error: `A ${target} with that value already exists`,
        code: err.code,
      });
      return;
    }

    if (err.code === 'P2003') {
      res.status(400).json({
        error: 'A referenced record is not available',
        code: err.code,
      });
      return;
    }

    if (err.code === 'P2025') {
      res.status(404).json({
        error: 'The requested resource was not found',
        code: err.code,
      });
      return;
    }
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    console.error('[DATABASE CONNECTION ERROR]', err);
    res.status(503).json({
      error: 'Database service temporarily unavailable. Please try again.',
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  if (!env.isProduction) {
    console.error('[SERVER ERROR]', err);
  } else {
    console.error('[SERVER ERROR]', message);
  }

  res.status(500).json({
    error: env.isProduction ? 'An unexpected error occurred' : message,
  });
}
