import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferDomain } from '../lib/domain.js';

test('finance hosts infer finance', () => {
  assert.equal(inferDomain('investing.com'), 'finance');
  assert.equal(inferDomain('www.hankyung.com'), 'finance');
  assert.equal(inferDomain('finance.yahoo.com'), 'finance');
  assert.equal(inferDomain('bloomberg.com'), 'finance');
});

test('code / academic / news / wiki still resolve', () => {
  assert.equal(inferDomain('github.com'), 'code');
  assert.equal(inferDomain('arxiv.org'), 'academic');
  assert.equal(inferDomain('reuters.com'), 'news');
  assert.equal(inferDomain('en.wikipedia.org'), 'wiki');
});

test('unknown / empty infer general', () => {
  assert.equal(inferDomain('some-random-blog.com'), 'general');
  assert.equal(inferDomain(''), 'general');
});
