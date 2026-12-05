import assert from 'node:assert/strict'
import test from 'node:test'
import { JsonWebTokenError, NotBeforeError, TokenExpiredError } from 'jsonwebtoken'
import { AppError } from '../../common/errors'
import { classifyAuthError, ensureActiveUser, optionalAuth, requireAuth } from './auth.middleware'
import { signAccessToken } from './jwt'

const buildReqRes = (authorization?: string) => {
  const req = { headers: { authorization } } as any
  const res = {} as any
  return { req, res }
}

const captureNext = () => {
  const calls: unknown[] = []
  const next = (arg?: unknown) => {
    calls.push(arg)
  }
  return { next, calls }
}

test('classifyAuthError passes an AppError through unchanged', () => {
  const original = new AppError('Account deleted', 'ACCOUNT_DELETED', 401)
  const result = classifyAuthError(original)
  assert.equal(result, original)
})

test('classifyAuthError maps JsonWebTokenError to 401 INVALID_TOKEN', () => {
  const result = classifyAuthError(new JsonWebTokenError('invalid signature'))
  assert.equal(result.statusCode, 401)
  assert.equal(result.code, 'INVALID_TOKEN')
})

test('classifyAuthError maps TokenExpiredError to 401 INVALID_TOKEN', () => {
  const result = classifyAuthError(new TokenExpiredError('jwt expired', new Date()))
  assert.equal(result.statusCode, 401)
  assert.equal(result.code, 'INVALID_TOKEN')
})

test('classifyAuthError maps NotBeforeError to 401 INVALID_TOKEN', () => {
  const result = classifyAuthError(new NotBeforeError('jwt not active', new Date()))
  assert.equal(result.statusCode, 401)
  assert.equal(result.code, 'INVALID_TOKEN')
})

test('classifyAuthError maps the local "Invalid token payload" error to 401 INVALID_TOKEN', () => {
  const result = classifyAuthError(new Error('Invalid token payload'))
  assert.equal(result.statusCode, 401)
  assert.equal(result.code, 'INVALID_TOKEN')
})

test('classifyAuthError maps a simulated Prisma P1017 error to 503 SERVICE_UNAVAILABLE', () => {
  const prismaError = Object.assign(new Error('Server has closed the connection'), { code: 'P1017' })
  const result = classifyAuthError(prismaError)
  assert.equal(result.statusCode, 503)
  assert.equal(result.code, 'SERVICE_UNAVAILABLE')
})

test('classifyAuthError maps an unknown error to 503 SERVICE_UNAVAILABLE (fail safe)', () => {
  const result = classifyAuthError(new TypeError('something unexpected'))
  assert.equal(result.statusCode, 503)
  assert.equal(result.code, 'SERVICE_UNAVAILABLE')
})

test('ensureActiveUser returns the user state on a successful lookup', async () => {
  const lookup = async () => ({ deletedAt: null, role: 'USER' as const, isBlocked: false })
  const result = await ensureActiveUser('user-1', lookup as any)
  assert.deepEqual(result, { role: 'USER', isBlocked: false })
})

test('ensureActiveUser throws 401 INVALID_TOKEN when the user is missing, without retrying', async () => {
  let callCount = 0
  const lookup = async () => {
    callCount += 1
    return null
  }
  await assert.rejects(
    () => ensureActiveUser('missing-user', lookup as any),
    (error: unknown) => error instanceof AppError && error.statusCode === 401 && error.code === 'INVALID_TOKEN'
  )
  assert.equal(callCount, 1)
})

test('ensureActiveUser throws 401 ACCOUNT_DELETED for a soft-deleted user', async () => {
  const lookup = async () => ({ deletedAt: new Date(), role: 'USER' as const, isBlocked: false })
  await assert.rejects(
    () => ensureActiveUser('deleted-user', lookup as any),
    (error: unknown) => error instanceof AppError && error.statusCode === 401 && error.code === 'ACCOUNT_DELETED'
  )
})

test('ensureActiveUser retries once and succeeds when the first attempt throws a non-AppError', async () => {
  let callCount = 0
  const lookup = async () => {
    callCount += 1
    if (callCount === 1) {
      throw Object.assign(new Error('Server has closed the connection'), { code: 'P1017' })
    }
    return { deletedAt: null, role: 'USER' as const, isBlocked: false }
  }
  const result = await ensureActiveUser('user-1', lookup as any)
  assert.deepEqual(result, { role: 'USER', isBlocked: false })
  assert.equal(callCount, 2)
})

test('ensureActiveUser propagates the error when both lookup attempts fail', async () => {
  let callCount = 0
  const lookup = async () => {
    callCount += 1
    throw Object.assign(new Error('Server has closed the connection'), { code: 'P1017' })
  }
  await assert.rejects(() => ensureActiveUser('user-1', lookup as any))
  assert.equal(callCount, 2)
})

test('requireAuth responds 503 SERVICE_UNAVAILABLE when the account lookup fails', async () => {
  const failingLookup = async () => {
    throw Object.assign(new Error('Server has closed the connection'), { code: 'P1017' })
  }
  const token = signAccessToken({ sub: 'user-1', email: 'a@b.com' })
  const { req, res } = buildReqRes(`Bearer ${token}`)
  const { next, calls } = captureNext()

  await requireAuth(req, res, next as any, failingLookup as any)

  assert.equal(calls.length, 1)
  const error = calls[0] as AppError
  assert.equal(error.statusCode, 503)
  assert.equal(error.code, 'SERVICE_UNAVAILABLE')
})

test('requireAuth responds 401 INVALID_TOKEN for an invalid token', async () => {
  const { req, res } = buildReqRes('Bearer not-a-real-token')
  const { next, calls } = captureNext()

  await requireAuth(req, res, next as any)

  assert.equal(calls.length, 1)
  const error = calls[0] as AppError
  assert.equal(error.statusCode, 401)
  assert.equal(error.code, 'INVALID_TOKEN')
})

test('optionalAuth responds 503 SERVICE_UNAVAILABLE when the account lookup fails', async () => {
  const failingLookup = async () => {
    throw Object.assign(new Error('Server has closed the connection'), { code: 'P1017' })
  }
  const token = signAccessToken({ sub: 'user-1', email: 'a@b.com' })
  const { req, res } = buildReqRes(`Bearer ${token}`)
  const { next, calls } = captureNext()

  await optionalAuth(req, res, next as any, failingLookup as any)

  assert.equal(calls.length, 1)
  const error = calls[0] as AppError
  assert.equal(error.statusCode, 503)
  assert.equal(error.code, 'SERVICE_UNAVAILABLE')
})

test('optionalAuth responds 401 INVALID_TOKEN for an invalid token', async () => {
  const { req, res } = buildReqRes('Bearer not-a-real-token')
  const { next, calls } = captureNext()

  await optionalAuth(req, res, next as any)

  assert.equal(calls.length, 1)
  const error = calls[0] as AppError
  assert.equal(error.statusCode, 401)
  assert.equal(error.code, 'INVALID_TOKEN')
})
