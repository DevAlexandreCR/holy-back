import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { errorHandler } from '../../common/errorHandler';
import { forgotPasswordRateLimiter } from './forgotPasswordRateLimit';

const createTestApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.post('/auth/forgot-password', forgotPasswordRateLimiter, (_req, res) => {
    res.json({ data: { ok: true } });
  });
  app.use(errorHandler);
  return app;
};

const withServer = async (run: (baseUrl: string) => Promise<void>) => {
  const app = createTestApp();
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
};

const postForgotPassword = (baseUrl: string, forwardedFor: string) =>
  fetch(`${baseUrl}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'X-Forwarded-For': forwardedFor },
  });

test('a sixth request from the same client address is rate limited', async () => {
  await withServer(async (baseUrl) => {
    const responses = [];
    for (let i = 0; i < 6; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      responses.push(await postForgotPassword(baseUrl, '203.0.113.5'));
    }

    for (let i = 0; i < 5; i += 1) {
      assert.equal(responses[i].status, 200, `request ${i + 1} should succeed`);
    }

    const sixthResponse = responses[5];
    assert.equal(sixthResponse.status, 429);
    const body = (await sixthResponse.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'RATE_LIMITED');
  });
});

test('a different X-Forwarded-For address is counted separately', async () => {
  await withServer(async (baseUrl) => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const response = await postForgotPassword(baseUrl, '203.0.113.10');
      assert.equal(response.status, 200);
    }

    const otherClientResponse = await postForgotPassword(baseUrl, '203.0.113.20');
    assert.equal(otherClientResponse.status, 200);
  });
});
