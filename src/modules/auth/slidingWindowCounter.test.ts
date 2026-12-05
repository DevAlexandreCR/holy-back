import assert from 'node:assert/strict';
import test from 'node:test';
import { SlidingWindowCounter } from './slidingWindowCounter';

test('allows up to max hits within the window for a key', () => {
  const counter = new SlidingWindowCounter({ windowMs: 1000, max: 3 });

  assert.equal(counter.consume('a@b.com'), true);
  assert.equal(counter.consume('a@b.com'), true);
  assert.equal(counter.consume('a@b.com'), true);
  assert.equal(counter.consume('a@b.com'), false);
});

test('tracks each key independently', () => {
  const counter = new SlidingWindowCounter({ windowMs: 1000, max: 1 });

  assert.equal(counter.consume('a@b.com'), true);
  assert.equal(counter.consume('c@d.com'), true);
  assert.equal(counter.consume('a@b.com'), false);
  assert.equal(counter.consume('c@d.com'), false);
});

test('allows a hit again once older hits fall outside the window', () => {
  let now = 0;
  const counter = new SlidingWindowCounter({ windowMs: 1000, max: 1, now: () => now });

  assert.equal(counter.consume('a@b.com'), true);
  now = 500;
  assert.equal(counter.consume('a@b.com'), false);
  now = 1001;
  assert.equal(counter.consume('a@b.com'), true);
});

test('a sliding window drops only the hits that have aged out', () => {
  let now = 0;
  const counter = new SlidingWindowCounter({ windowMs: 1000, max: 2, now: () => now });

  assert.equal(counter.consume('a@b.com'), true);
  now = 600;
  assert.equal(counter.consume('a@b.com'), true);
  now = 1001;
  assert.equal(counter.consume('a@b.com'), true);
  assert.equal(counter.consume('a@b.com'), false);
});
