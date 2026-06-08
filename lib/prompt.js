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

export function buildSubPrompt(subIntent) {
  return {
    translate:  '한국어로 번역만. 설명 없이 번역문만.',
    etymology:  '어원만. 라틴어·그리스어 등 어디서 왔는지, 원래 뜻. 한 문장, 한국어.',
    example:    '짧은 예문 하나와 그 예문 속 뜻. 한국어.',
    deep:       '더 자세히. 배경지식·원리·관련 개념까지. 3문장 이내. 한국어.',
    remember:   '이 단어/개념을 기억하기 위한 핵심 한 줄 + 기억 훅(연상어 또는 비유). 한국어.',
    role:       '이 글에서 이 단어/인물/기관의 역할. 한 문장. 한국어.',
    elsewhere:  '이 단어/인물이 다른 분야·문맥에서는 어떤 의미인지. 한 문장. 한국어.',
    compare:    '이 수치를 비교할 기준과 함께. 한 문장. 한국어.',
    source:     '이 수치·주장의 출처나 근거를 알 수 있는 단서. 한 문장. 한국어.',
    core:       '이 문장에서 핵심 메시지 한 줄. 한국어.',
    premise:    '이 문장이 전제하는 숨은 가정. 한 문장. 한국어.',
    kanji_comp: '한자 구성(부수·부품) + 각 부품 뜻. 한 줄. 한국어.',
    kanji_ex:   '이 한자가 들어간 한자어 예 3개. 한 줄. 한국어.',
    expand:     '약어 풀어쓰기 + 예시 문장. 한 줄. 한국어.',
  }[subIntent] ?? '더 자세히 설명해줘. 한국어.';
}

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

export const CHIPS = {
  word:         ['translate', 'etymology', 'example', 'deep', 'remember', 'role'],
  cjk:          ['translate', 'kanji_comp', 'kanji_ex', 'remember', 'role'],
  abbrev:       ['expand', 'deep', 'remember', 'role'],
  named_entity: ['role', 'elsewhere', 'remember'],
  number:       ['compare', 'source', 'role'],
  sentence:     ['translate', 'core', 'premise', 'deep'],
};

export const CHIP_LABEL = {
  translate:  '번역',
  etymology:  '어원',
  example:    '예문',
  deep:       '더',
  remember:   '기억',
  role:       '이 글에서',
  elsewhere:  '다른 맥락',
  compare:    '비교',
  source:     '출처',
  core:       '핵심',
  premise:    '숨은 전제',
  kanji_comp: '구성',
  kanji_ex:   '한자어',
  expand:     '풀어쓰기',
};
