import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, buildUserPrompt } from '../lib/prompt.js';

test('finance word prompt carries domain hint + dictionary form', () => {
  const p = buildPrompt({ domain: 'finance', tokenType: 'word' });
  assert.match(p, /경제/);
  assert.match(p, /사전/);
  assert.match(p, /지어내지/);
});

test('abbrev prompt asks for the 3-line form', () => {
  const p = buildPrompt({ domain: 'code', tokenType: 'abbrev' });
  assert.match(p, /3줄/);
  assert.match(p, /개발/);
});

test('word + abbrev send surrounding context', () => {
  const ctx = '... interest rates and leverage in the market ...';
  assert.match(buildUserPrompt({ tokenType: 'word', token: 'leverage', context: ctx }), /맥락:/);
  assert.match(buildUserPrompt({ tokenType: 'abbrev', token: 'API', context: ctx }), /맥락:/);
});

test('cjk stays context-free (out of scope, unchanged)', () => {
  const out = buildUserPrompt({ tokenType: 'cjk', token: '構造', context: 'some context' });
  assert.doesNotMatch(out, /맥락:/);
  assert.equal(out, '"構造"');
});

test('no context available just the token', () => {
  assert.equal(buildUserPrompt({ tokenType: 'word', token: 'leverage', context: '' }), '"leverage"');
});
