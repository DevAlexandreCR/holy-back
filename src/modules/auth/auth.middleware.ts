import { UserRole } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { JsonWebTokenError } from 'jsonwebtoken';
import { AppError, isAppError } from '../../common/errors';
import { prisma } from '../../config/db';
import { verifyAccessToken } from './jwt';

export const classifyAuthError = (error: unknown): AppError => {
  if (isAppError(error)) {
    return error;
  }

  if (
    error instanceof JsonWebTokenError ||
    (error instanceof Error && error.message === 'Invalid token payload')
  ) {
    return new AppError('Invalid or expired token', 'INVALID_TOKEN', 401, error);
  }

  return new AppError('Service unavailable', 'SERVICE_UNAVAILABLE', 503, error);
};

type UserLookupResult = { deletedAt: Date | null; role: UserRole; isBlocked: boolean } | null;
type UserLookup = (userId: string) => Promise<UserLookupResult>;

const defaultUserLookup: UserLookup = (userId) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: { deletedAt: true, role: true, isBlocked: true },
  });

export const ensureActiveUser = async (userId: string, lookup: UserLookup = defaultUserLookup) => {
  let user: UserLookupResult;
  try {
    user = await lookup(userId);
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }
    user = await lookup(userId);
  }

  if (!user) {
    throw new AppError('Invalid or expired token', 'INVALID_TOKEN', 401);
  }

  if (user.deletedAt) {
    throw new AppError('Account deleted', 'ACCOUNT_DELETED', 401);
  }

  return {
    role: user.role,
    isBlocked: user.isBlocked,
  };
};

const getBearerToken = (header?: string) => {
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.replace('Bearer ', '').trim();
};

export const requireAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
  lookup: UserLookup = defaultUserLookup
) => {
  const token = getBearerToken(req.headers.authorization);
  if (!token) {
    return next(new AppError('Authentication required', 'AUTH_REQUIRED', 401));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    return next(classifyAuthError(error));
  }

  try {
    const userState = await ensureActiveUser(payload.sub, lookup);
    req.user = { ...payload, role: userState.role, isBlocked: userState.isBlocked };
    return next();
  } catch (error) {
    return next(classifyAuthError(error));
  }
};

export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
  lookup: UserLookup = defaultUserLookup
) => {
  const token = getBearerToken(req.headers.authorization);
  if (!token) {
    return next();
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    return next(classifyAuthError(error));
  }

  try {
    const userState = await ensureActiveUser(payload.sub, lookup);
    req.user = { ...payload, role: userState.role, isBlocked: userState.isBlocked };
    return next();
  } catch (error) {
    return next(classifyAuthError(error));
  }
};
