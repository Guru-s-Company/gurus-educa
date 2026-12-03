import type { Request, Response, NextFunction } from "express";
import { z } from "zod/v4";
import { ValidationError } from "../lib/errors";

// Estende Request para incluir dados validados
declare global {
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
      validatedParams?: unknown;
      validatedBody?: unknown;
    }
  }
}

export function validateBody<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.validatedBody = await schema.parseAsync(req.body);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        throw new ValidationError("Dados de entrada inválidos", err.issues.map((issue) => ({
          path: Array.isArray(issue.path) ? issue.path.join(".") : String(issue.path),
          message: issue.message,
        })));
      }
      next(err);
    }
  };
}

export function validateQuery<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.validatedQuery = await schema.parseAsync(req.query);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        throw new ValidationError("Parâmetros de consulta inválidos", err.issues.map((issue) => ({
          path: Array.isArray(issue.path) ? issue.path.join(".") : String(issue.path),
          message: issue.message,
        })));
      }
      next(err);
    }
  };
}

export function validateParams<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.validatedParams = await schema.parseAsync(req.params);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        throw new ValidationError("Parâmetros de rota inválidos", err.issues.map((issue) => ({
          path: Array.isArray(issue.path) ? issue.path.join(".") : String(issue.path),
          message: issue.message,
        })));
      }
      next(err);
    }
  };
}