# Context-Aware Dictionary Answers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make GazeAI's first dictionary answer context-aware (domain + surrounding text) for English→Korean `word` and `abbrev` tokens, with a fixed answer form and accuracy guardrails.

**Architecture:** Two cheap context signals feed the model: (1) a domain hint derived from the page hostname, (2) the surrounding sentence from the DOM. The output stays a clean dictionary form — context only selects the correct sense, it is not narrated. `inferDomain` moves into a pure, testable `lib/domain.js` (with a new `finance` domain); user-prompt assembly moves into `lib/prompt.js` as `buildUserPrompt`. `buildPrompt` gains a base guardrail and per-domain hints, plus new `word`/`abbrev` format instructions.

**Tech Stack:** Chrome Extension MV3, ES modules, Groq streaming API (`llama-3.3-70b-versatile`), Node's built-in `node:test` for unit tests.

**Scope:** `word` + `abbrev` only, English→Korean. `cjk` / `named_entity` / `number` / `sentence` answer forms are left unchanged.

---

## File Structure

- **Create** `package.json` — enables `node --test` on ES modules (Chrome ignores it).
- **Create** `lib/domain.js` — host sets + `inferDomain(hostname)`, moved out of `background.js`, plus a new `finance` domain. One responsibility: hostname → domain.
- **Create** `tests/domain.test.js` — unit tests for `inferDomain`.
- **Create** `tests/prompt.test.js` — unit tests for `buildPrompt` + `buildUserPrompt`.
- **Modify** `lib/prompt.js` — base guardrail, per-domain hints, new `word`/`abbrev` formats, new `buildUserPrompt`.
- **Modify** `background.js` — import `inferDomain` from `lib/domain.js`, use `buildUserPrompt`, bump `abbrev` token limit, delete moved code.

---

## Task 0 (optional): Initialize git

Only if you want commit checkpoints. Skip if you don't use git here.

- [ ] **Step 1: Init**

```bash
cd "C:/Users/ummdd/OneDrive/Desktop/program/cursor"
git init
git add -A
git commit -m "chore: snapshot before context-aware dictionary work"
```

If you skip this, ignore every "Commit" step below.

---

## Task 1: Enable Node ES-module tests

**Files:**
- Create: `package.json`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "gazeai",
  "version": "0.3.1",
  "private": true,
  "type": "module"
}
```

- [ ] **Step 2: Verify Node sees it as a module project**

Run: `node --input-type=module -e "console.log('esm ok')"`
Expected: prints `esm ok` with no error.

- [ ] **Step 3 (optional): Commit**

```bash
git add package.json
git commit -m "chore: add package.json for node:test (type=module)"
```

---

## Task 2: Extract `inferDomain` into `lib/domain.js` with a new `finance` domain

**Files:**
- Create: `lib/domain.js`
- Test: `tests/domain.test.js`

- [ ] **Step 1: Write the failing test**

Create `tests/domain.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferDomain } from '../lib/domain.js';

test('finance hosts → finance', () => {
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

test('unknown / empty → general', () => {
  assert.equal(inferDomain('some-random-blog.com'), 'general');
  assert.equal(inferDomain(''), 'general');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/domain.test.js`
Expected: FAIL — `Cannot find module '../lib/domain.js'`.

- [ ] **Step 3: Write minimal implementation**

Create `lib/domain.js`:

```js
const CODE_HOSTS = new Set([
  'github.com', 'stackoverflow.com', 'developer.mozilla.org',
  'docs.python.org', 'docs.rs', 'pkg.go.dev', 'npmjs.com',
  'cppreference.com', 'devdocs.io', 'jsr.io', 'crates.io',
  'learn.microsoft.com', 'developer.apple.com', 'developer.android.com',
  'inflearn.com', 'udemy.com',
]);

const ACADEMIC_HOSTS = new Set([
  'arxiv.org', 'scholar.google.com', 'pubmed.ncbi.nlm.nih.gov',
  'semanticscholar.org', 'dbpia.co.kr', 'riss.kr', 'kci.go.kr',
  'jstor.org', 'sciencedirect.com', 'ieeexplore.ieee.org',
  'springer.com', 'nature.com', 'science.org', 'cell.com',
]);

const FINANCE_HOSTS = new Set([
  'investing.com', 'bloomberg.com', 'wsj.com', 'ft.com',
  'marketwatch.com', 'cnbc.com', 'coindesk.com', 'morningstar.com',
  'seekingalpha.com', 'finance.yahoo.com',
  'hankyung.com', 'mk.co.kr', 'edaily.co.kr', 'mt.co.kr',
  'sedaily.com', 'fnnews.com', 'wowtv.co.kr',
]);

const NEWS_HOSTS = new Set([
  'naver.com', 'daum.net', 'nytimes.com', 'bbc.com', 'bbc.co.uk',
  'theguardian.com', 'reuters.com', 'ap.org',
  'chosun.com', 'joins.com', 'hani.co.kr',
  'yonhapnews.co.kr', 'yna.co.kr',
]);

const DOC_HOSTS = new Set([
  'notion.so', 'docs.google.com', 'confluence.atlassian.com',
  'gitbook.io', 'readme.io',
]);

export function inferDomain(hostname) {
  if (!hostname) return 'general';
  const h = hostname.replace(/^www\./, '');
  if (CODE_HOSTS.has(h)) return 'code';
  if (ACADEMIC_HOSTS.has(h)) return 'academic';
  if (FINANCE_HOSTS.has(h)) return 'finance';
  if (NEWS_HOSTS.has(h)) return 'news';
  if ([...DOC_HOSTS].some(d => h.includes(d))) return 'doc';
  if (h === 'namu.wiki' || h.includes('wikipedia.org')) return 'wiki';
  return 'general';
}
```

> Note: `bloomberg.com` and `hankyung.com` were in `NEWS_HOSTS` in `background.js`; they are intentionally moved to `FINANCE_HOSTS` here and removed from `NEWS_HOSTS`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/domain.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5 (optional): Commit**

```bash
git add lib/domain.js tests/domain.test.js
git commit -m "feat: extract inferDomain into lib/domain.js with finance domain"
```

---

## Task 3: Add base guardrail, per-domain hints, and new `word`/`abbrev` formats to `lib/prompt.js`

**Files:**
- Modify: `lib/prompt.js:1-20` (`buildPrompt`)
- Test: `tests/prompt.test.js`

- [ ] **Step 1: Write the failing test**

Create `tests/prompt.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt } from '../lib/prompt.js';

test('finance word prompt carries domain hint + dictionary form', () => {
  const p = buildPrompt({ domain: 'finance', tokenType: 'word' });
  assert.match(p, /경제/);        // finance domain hint present
  assert.match(p, /사전/);        // dictionary-style instruction present
  assert.match(p, /지어내지/);    // base accuracy guardrail present
});

test('abbrev prompt asks for the 3-line form', () => {
  const p = buildPrompt({ domain: 'code', tokenType: 'abbrev' });
  assert.match(p, /3줄/);         // 3-line format instruction present
  assert.match(p, /개발/);        // code domain hint present
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompt.test.js`
Expected: FAIL — assertions on `경제` / `3줄` not found (current prompts lack them).

- [ ] **Step 3: Write minimal implementation**

Replace `lib/prompt.js` lines 1–20 (the `buildPrompt` function) with:

```js
const BASE = '너는 웹페이지를 읽는 사람을 위한 인라인 사전이야. 한국어로, 군더더기 없이 간결하게 답해. 맥락(사이트 도메인·주변 문장)에 맞는 뜻을 골라. 확실하지 않으면 지어내지 말고 가장 가능성 높은 뜻을 고른 뒤 다른 뜻을 함께 적어.';

const DOMAIN_HINT = {
  finance:  '이 페이지는 경제·금융 사이트. 모호한 용어는 경제·금융 맥락으로 우선 해석.',
  code:     '이 페이지는 개발/기술 사이트. 모호한 용어는 개발 맥락으로 우선 해석.',
  academic: '이 페이지는 학술 사이트. 학술·연구 맥락으로 우선 해석.',
  news:     '이 페이지는 뉴스 사이트. 시사·일반 맥락으로 해석.',
};

export function buildPrompt({ domain, tokenType, isRevisit, subIntent }) {
  if (subIntent) return [BASE, buildSubPrompt(subIntent)].join(' ');

  const revisitNote = isRevisit
    ? '사용자가 이미 한번 본 내용임. 정의 반복 X. 핵심 포인트만 다르게 강조.'
    : '';

  const domainHint = DOMAIN_HINT[domain] ?? '';

  const typePrompt = {
    cjk:          '한자나 한문이면 음·뜻·구성을 한 줄로. 일본어·중국어면 발음과 뜻. 한국어로.',
    word:         '일반 영어 단어. 한국어 뜻만 사전처럼 간결하게 1~2줄. 형식: [한국어 뜻] — [짧은 부연]. "이 글에서" 같은 맥락 해설은 넣지 마. 맥락은 다의어 중 맞는 뜻을 고르는 데만 써.',
    abbrev:       '영어 약어. 정확히 3줄로 답해. 1줄: 풀어쓴 영어 원형. 2줄: 각 단어의 한국어 뜻을 "응용(application)" 형식으로. 3줄: "— "로 시작하는 전체 뜻 한 줄. 맥락상 뜻이 여러 개면 가장 맞는 걸 먼저 쓰고, 마지막에 "(다른 뜻: ...)" 한 줄 추가. 맥락으로 확실하면 다른 뜻 생략.',
    named_entity: '누구/무엇인지 한 줄. 한국어. 이 글에서의 역할 언급 금지.',
    number:       '한국어로 읽기 + 단위 설명. 한 줄.',
    sentence:     '한국어로 자연스럽게 번역. 번역문만. 설명·해석 금지.',
  }[tokenType] ?? '뜻만 한 줄로. 한국어.';

  return [BASE, domainHint, revisitNote, typePrompt].filter(Boolean).join(' ');
}
```

> `buildSubPrompt`, `CHIPS`, `CHIP_LABEL` below this function stay exactly as they are.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompt.test.js`
Expected: PASS (2 tests).

- [ ] **Step 5: Syntax-check the module**

Run: `node --check lib/prompt.js`
Expected: no output (valid).

- [ ] **Step 6 (optional): Commit**

```bash
git add lib/prompt.js tests/prompt.test.js
git commit -m "feat: domain hints + base guardrail + word/abbrev answer forms"
```

---

## Task 4: Add `buildUserPrompt` so `word`/`abbrev` always send context

**Files:**
- Modify: `lib/prompt.js` (add `buildUserPrompt` export, e.g. after `buildSubPrompt`)
- Test: `tests/prompt.test.js` (append)

- [ ] **Step 1: Write the failing test**

Append to `tests/prompt.test.js`:

```js
import { buildUserPrompt } from '../lib/prompt.js';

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

test('no context available → just the token', () => {
  assert.equal(buildUserPrompt({ tokenType: 'word', token: 'leverage', context: '' }), '"leverage"');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/prompt.test.js`
Expected: FAIL — `buildUserPrompt` is not exported.

- [ ] **Step 3: Write minimal implementation**

Add this function to `lib/prompt.js` (right after the `buildSubPrompt` function):

```js
export function buildUserPrompt({ tokenType, token, context, subIntent }) {
  const needsContext = !!context && (
    tokenType === 'word' ||
    tokenType === 'abbrev' ||
    tokenType === 'sentence' ||
    tokenType === 'number' ||
    ['role', 'core', 'premise'].includes(subIntent ?? '')
  );
  return needsContext
    ? `맥락:\n"""\n${context}\n"""\n\n대상: "${token}"`
    : `"${token}"`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/prompt.test.js`
Expected: PASS (all prompt tests).

- [ ] **Step 5 (optional): Commit**

```bash
git add lib/prompt.js tests/prompt.test.js
git commit -m "feat: buildUserPrompt sends context for word/abbrev"
```

---

## Task 5: Wire the new modules into `background.js`

**Files:**
- Modify: `background.js:1` (imports), `:6-42` (delete moved code), `:82-93` (use new helpers)

- [ ] **Step 1: Update imports (line 1–4)**

Replace:

```js
import { buildPrompt, CHIPS, CHIP_LABEL } from './lib/prompt.js';
```

with:

```js
import { buildPrompt, buildUserPrompt, CHIPS, CHIP_LABEL } from './lib/prompt.js';
import { inferDomain } from './lib/domain.js';
```

- [ ] **Step 2: Delete the moved host sets and `inferDomain` (lines 6–42)**

Remove the entire block from `const CODE_HOSTS = new Set([` through the closing `}` of `function inferDomain(hostname) { ... }`. (These now live in `lib/domain.js`.) Leave the `chrome.runtime.onConnect` listener and everything below it intact.

- [ ] **Step 3: Replace the user-prompt block inside `handleExplain` (old lines 85–91)**

Replace:

```js
  const needsContext = tokenType === 'sentence'
    || tokenType === 'number'
    || ['role', 'core', 'premise'].includes(subIntent ?? '');

  const userPrompt = needsContext && context
    ? `맥락:\n"""\n${context}\n"""\n\n단어: "${token}"`
    : `"${token}"`;
```

with:

```js
  const userPrompt = buildUserPrompt({ tokenType, token, context, subIntent });
```

- [ ] **Step 4: Bump the `abbrev` token limit (old line 93)**

Replace:

```js
  const maxTokens = subIntent === 'deep' ? 200 : (tokenType === 'sentence' ? 120 : 80);
```

with:

```js
  const maxTokens = subIntent === 'deep'
    ? 200
    : (tokenType === 'sentence' || tokenType === 'abbrev' ? 120 : 80);
```

- [ ] **Step 5: Syntax-check**

Run: `node --check background.js`
Expected: no output (valid).

- [ ] **Step 6: Confirm no stray references to the deleted symbols**

Run: `node --check background.js && node --check lib/prompt.js && node --check lib/domain.js`
Expected: no output. (If `inferDomain`/`CODE_HOSTS` were referenced anywhere else they'd surface as runtime issues — grep to be safe: search `background.js` for `CODE_HOSTS`, `NEWS_HOSTS`, `DOC_HOSTS` and confirm zero matches remain.)

- [ ] **Step 7 (optional): Commit**

```bash
git add background.js
git commit -m "feat: background uses lib/domain inferDomain + buildUserPrompt"
```

---

## Task 6: Manual verification in Chrome

**Files:** none (runtime check)

- [ ] **Step 1: Reload the extension**

Go to `chrome://extensions` → find GazeAI → click the reload icon. (Make sure 개발자 모드 is on and the folder is loaded as an unpacked extension.)

- [ ] **Step 2: Domain disambiguation — finance**

Open `https://www.investing.com` (or 한경/매경), hover the English word **"leverage"** in an article (dwell ~1.5s).
Expected: Korean dictionary answer in the **finance** sense (레버리지/차입 투자), 1–2 lines, no "이 글에서…" narration.

- [ ] **Step 3: Domain disambiguation — code**

Open a GitHub README or MDN page, hover **"leverage"** or another polyseme.
Expected: a general/dev-sense answer different from the finance one — proving domain context changed the meaning.

- [ ] **Step 4: Abbreviation 3-line form**

Hover an abbreviation like **"API"** on a dev page.
Expected: 3 lines — (1) `Application Programming Interface`, (2) each word's Korean meaning in `응용(application)` form, (3) `— ` overall meaning.

- [ ] **Step 5: Ambiguous abbreviation**

Hover an ambiguous abbreviation (e.g. **"RA"**, **"PER"**) on a finance/economics page.
Expected: the context-fitting expansion first, then a `(다른 뜻: …)` line.

- [ ] **Step 6: No-key / error paths still work**

Temporarily clear the API key in the popup, hover a word.
Expected: the `NO_KEY` error with the "팝업에서 설정" button — confirming error handling is intact.

---

## Self-Review (completed)

- **Spec coverage:** context-aware-by-default (Tasks 3–5), domain signal incl. finance (Task 2), hedge+alternatives for ambiguous abbrev (Task 3 abbrev format), `word`=dictionary form / `abbrev`=3-line form (Task 3), guardrail system prompt (Task 3 BASE), token-limit bump (Task 5). All covered.
- **Placeholder scan:** none — every code/test step is complete.
- **Type consistency:** `buildUserPrompt({ tokenType, token, context, subIntent })` defined in Task 4 and called with the same shape in Task 5; `inferDomain(hostname)` defined in Task 2, imported/called in Task 5. Consistent.
- **Out of scope (intentional):** `cjk`/`named_entity`/`number`/`sentence` forms unchanged; `named_entity` deliberately does NOT get context this round (kept surgical to the word+abbrev scope).
```
