import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/db';
import * as resetEmailService from './resetEmail.service';
import { forgotPassword } from './auth.service';

// prisma.user's methods are Proxy-backed, so node:test's mock.method can't
// patch them; swap the function directly and restore it afterwards.
const withMockedPrismaUserMethod = async <K extends 'findUnique' | 'update'>(
  method: K,
  impl: (typeof prisma.user)[K],
  run: () => Promise<void>,
) => {
  const original = prisma.user[method];
  prisma.user[method] = impl;
  try {
    await run();
  } finally {
    prisma.user[method] = original;
  }
};

test('the 4th forgot-password request for the same email within the window is suppressed', async (t) => {
  const email = 'rate-limited-user@example.com';
  const existingUser = {
    id: 'user-1',
    email,
    resetToken: null,
    resetTokenExpiresAt: null,
  };

  const updateCalls: unknown[] = [];
  const mailerCalls: unknown[] = [];
  t.mock.method(resetEmailService, 'sendResetPasswordEmail', async (...args: unknown[]) => {
    mailerCalls.push(args);
  });

  await withMockedPrismaUserMethod(
    'findUnique',
    (async () => existingUser) as unknown as (typeof prisma.user)['findUnique'],
    () =>
      withMockedPrismaUserMethod(
        'update',
        (async (args: unknown) => {
          updateCalls.push(args);
          return existingUser;
        }) as unknown as (typeof prisma.user)['update'],
        async () => {
          const responses = [];
          for (let i = 0; i < 4; i += 1) {
            // eslint-disable-next-line no-await-in-loop
            responses.push(await forgotPassword(email));
          }

          assert.equal(updateCalls.length, 3);
          assert.equal(mailerCalls.length, 3);
          for (const response of responses) {
            assert.equal(
              response.message,
              'If an account exists, password reset instructions will be sent shortly',
            );
          }
        },
      ),
  );
});

test('a non-existent email is never rate limited and never touches the token or the mailer', async (t) => {
  const mailerMock = t.mock.method(resetEmailService, 'sendResetPasswordEmail', async () => {});

  let updateCallCount = 0;
  await withMockedPrismaUserMethod(
    'findUnique',
    (async () => null) as unknown as (typeof prisma.user)['findUnique'],
    () =>
      withMockedPrismaUserMethod(
        'update',
        (async () => {
          updateCallCount += 1;
          throw new Error('update should not be called for a non-existent user');
        }) as unknown as (typeof prisma.user)['update'],
        async () => {
          for (let i = 0; i < 4; i += 1) {
            // eslint-disable-next-line no-await-in-loop
            await forgotPassword('nobody@example.com');
          }
        },
      ),
  );

  assert.equal(updateCallCount, 0);
  assert.equal(mailerMock.mock.callCount(), 0);
});
