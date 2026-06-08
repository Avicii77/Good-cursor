# GazeAI PRD

## 0. 한 줄 정의

GazeAI는 웹페이지를 읽다가 모르는 단어·약어·고유명사·숫자를 만났을 때, **읽던 자리를 떠나지 않고 지금 이 문맥에 맞는 뜻**을 바로 보여주는 Chrome Extension이다.

## 1. 제품 요약

사용자가 웹페이지에서 모르는 토큰 위에 커서를 머무르거나 텍스트를 선택하면, GazeAI는 커서 아래 토큰과 **주변 문맥**을 함께 수집해 현재 페이지의 도메인(개발/학술/뉴스/문서/위키)에 맞는 짧은 설명을 툴팁으로 보여준다.

핵심 가치는 두 가지이고, 이 둘이 분리되면 안 된다.

1. **문맥 이탈 제거** — 검색창·번역기·AI 채팅창으로 탭을 옮기지 않는다.
2. **문맥 기반 해석** — 같은 약어라도 지금 읽는 글에 맞는 뜻을 고른다.

이미 무료 사전·hover 확장 프로그램·ChatGPT가 "뜻 찾기"라는 기능 자체는 해결했다. GazeAI가 노리는 미해결 영역은 **"뜻을 못 찾는 문제"가 아니라 "탭을 옮기지 않고도 지금 문맥에 맞는 정확한 뜻을 얻는 문제"**다.

## 2. 문제 정의

### 2.1 겉으로 보이는 문제와 진짜 문제

겉보기 문제는 "모르는 단어를 더 빨리 찾고 싶다"이다. 하지만 단일 의미를 가진 평범한 단어는 기존 사전·hover 확장(예: 5만+ 사용자 규모의 대중적 확장들)이 이미 잘 처리한다. 이 영역은 무료이고 포화 상태다.

미해결로 남은 진짜 문제는 **모호성(ambiguity)**이다.

- 의학 문헌(MEDLINE)에서 약어의 **81%가 모호하며 평균 약 16개의 의미**를 가진다. 정제된 용어 사전(UMLS)에서도 **33%가 모호하다.** `RA`는 심장내과 문서에선 *right atrial*, 류마티스 문서에선 *rheumatoid arthritis*이며, **오직 주변 문맥으로만 구분된다.** (출처: PMC1560669, PMC10932973)
- 직장 약어 문제도 "단어를 모르는 것"이 아니라 **조용히 틀리게 추측하는 것**이다. 직원의 86%가 사내 약어를 쓰지만 **36%는 실제 뜻을 모르고**, **60%는 사내 용어를 스스로 알아내야 했으며**, **40%는 용어를 몰라서 실수를 저질렀다.** (출처: WorkLife / Quartz 설문)

즉, 위험한 것은 빈칸이 아니라 **확신에 찬 잘못된 추측**이다. 사용자는 이 문제를 "단어를 몰랐다"로 느끼지 않고 한참 뒤에 "버그를 냈다 / 회의에서 헛다리를 짚었다"로 느낀다.

### 2.2 기존 대안과 한계

| 대안 | 흐름 유지 | 문맥 반영 | 한계 |
|---|---|---|---|
| 일반 검색 / 사전 | △ | ✕ | 모호한 약어에 엉뚱한 뜻을 준다 |
| hover/popup 사전 확장 | ◎ | ✕ | 단일 의미 단어·어학용. 도메인 약어 구분 못 함 |
| ChatGPT에 붙여넣기 | ✕ | ◎ | 탭 이동 + 문맥 수동 복사. 실시간엔 너무 느림 |
| 동료에게 묻기 | ✕ | ◎ | 사회적 비용 큼. 혼자 읽을 땐 불가능 |
| 그냥 추측하고 넘어감 | ◎ | ✕ | 40% 실수율의 원인. 기본 행동 |

**문제의 본질은 사람 머릿속이 아니라 "본문과 검색 도구 사이의 간극"에 있다.** 모든 기존 도구는 사람이 직접 문맥을 옮겨 나르도록 강제하고, 사용자는 바로 그 지점에서 포기하고 추측한다.

GazeAI는 사용자가 문맥을 복사하지 않아도 **화면에 있는 문맥을 자동으로 읽어** 이 간극을 메운다.

## 3. 목표 사용자

### 3.1 핵심 사용자 (가설)

문맥에 따라 뜻이 달라지는 용어를 자주 만나고, 잘못 읽으면 비용이 발생하는 사람.

- 개발 문서·RFC·에러 메시지를 읽는 개발자 (특히 비원어민)
- 영어 논문·아카이브를 읽는 학생·연구자
- 금융/의료/법률 등 전문 도메인에 새로 들어온 분석가·주니어
- 해외 뉴스·위키를 읽는 지식 노동자

> 가장 통증이 큰 사람 가설: **"이직·신규 도메인으로 온 비원어민 지식 노동자"** — 모호한 약어 앞에서 빠른 검색을 신뢰하지 못해, 찾는 대신 기억에서 추측하고, 그 추측이 조용히 틀린다. (인터뷰로 깨야 할 가설)

### 3.2 사용자 상황

- 지금 읽는 문맥을 유지한 채 빠르게 뜻을 알고 싶다.
- 긴 답변보다 1-3문장의 짧은 설명을 선호한다.
- 검색 결과를 뒤지는 것보다 바로 이해 가능한 설명을 원한다.
- 모호한 약어에서 "지금 이 글 기준"의 뜻을 원한다.

## 4. 제품 목표

### 4.1 North Star Metric

사용자가 읽는 도중 외부 검색·번역기·AI 채팅창으로 **이탈하는 횟수**를 줄인다.

### 4.2 핵심 성공 기준

- hover 또는 텍스트 선택만으로 설명을 받는다.
- 별도 모드 선택 없이 **문맥에 맞는** 답을 받는다.
- 최초 응답은 빠르게 스트리밍되어 읽기 흐름을 크게 방해하지 않는다.
- 모호한 토큰일수록 주변 문맥/도메인이 답에 반영된다.
- follow-up chip으로 더 좁은 설명을 요청할 수 있다.
- API key, dwell time, 활성화 상태를 popup에서 설정한다.
- 최근 사용 통계를 확인한다.

### 4.3 가치 검증 지표 (제품이 진짜 문제를 푸는지)

- **모호 토큰 비중**: 설명 요청 중 약어/고유명사 등 모호 토큰이 차지하는 비율 (높을수록 핵심 통증에 적중).
- **재추측 회피**: hover 후 외부 탭 이동 없이 chip으로 이어지는 비율.
- **revisit 감소**: 같은 토큰 재방문 시 설명 반복 요청이 줄어드는 추세.

## 5. 핵심 사용자 흐름

### 5.1 Hover 설명

1. 사용자가 웹페이지를 읽는다.
2. 모르는 단어 또는 의미가 애매한 부분 위에 커서를 둔다.
3. 설정된 dwell time이 지나면 content script가 커서 아래 token을 감지한다.
4. 감지한 token, token type, 주변 문맥, 페이지 host 정보를 background service worker로 보낸다.
5. background가 도메인과 token type에 맞는 prompt를 생성한다.
6. Groq API에서 streaming 응답을 받는다.
7. 페이지 위 tooltip에 설명을 표시한다.
8. 필요하면 사용자가 follow-up chip을 누른다.

### 5.2 선택 텍스트 설명

1. 사용자가 단어, 문장, 문단 일부를 드래그해서 선택한다.
2. mouseup 이벤트에서 선택 텍스트와 주변 문맥을 감지한다.
3. 선택 길이와 형태에 따라 token type을 분류한다.
4. 동일한 설명 요청 흐름을 통해 tooltip을 표시한다.

### 5.3 설정 변경

1. 사용자가 extension popup을 연다.
2. Groq API key를 저장한다.
3. hover 대기 시간 dwell time을 조정한다.
4. extension 활성화 여부를 켜거나 끈다.
5. 통계 화면으로 이동할 수 있다.

## 6. 기능 요구사항

### 6.1 Token 감지

시스템은 커서 위치를 기준으로 다음 token을 감지해야 한다.

| Token Type | 설명 | 예시 |
|---|---|---|
| `word` | 일반 영어 단어 또는 한국어 단어 | entropy, 확률 |
| `cjk` | 한자, 일본어, 중국어 계열 문자 | 構造, 日本 |
| `abbrev` | 대문자 약어 | API, DOM |
| `named_entity` | 문장 중간의 고유명사 | React, Groq |
| `number` | 숫자와 단위성 표현 | 3.14, 10,000 |
| `sentence` | 선택된 문장 또는 긴 텍스트 | 선택 문장 전체 |

> `abbrev`와 `named_entity`는 모호성이 가장 큰 토큰이므로 문맥/도메인 반영이 특히 중요하다. (2.1의 81% 통계가 가리키는 영역)

### 6.2 문맥 추출

시스템은 token 주변의 텍스트를 최대한 함께 전달해야 한다.

현재 구현은 DOM 전체 텍스트를 모은 뒤, 감지된 element 주변 약 300자 전후의 문맥을 추출한다.

문맥이 특히 필요한 경우:

- 선택 텍스트가 문장인 경우
- 숫자의 의미를 설명해야 하는 경우
- 모호한 약어·고유명사인 경우
- `role`, `core`, `premise` 같은 follow-up intent가 선택된 경우

### 6.3 도메인 추론

페이지 hostname을 기준으로 답변 스타일을 조정해야 한다. 같은 약어를 도메인에 따라 다르게 해석하기 위한 1차 신호다.

| Domain | 대표 host | 답변 방향 |
|---|---|---|
| `code` | GitHub, Stack Overflow, MDN, docs.python.org | 개발 문맥 우선 |
| `academic` | arxiv, PubMed, Semantic Scholar | 학술적 정의와 개념 우선 |
| `news` | Reuters, Bloomberg, Naver, Daum | 기사 문맥과 배경 우선 |
| `doc` | Notion, Google Docs, Confluence | 문서 맥락 우선 |
| `wiki` | Wikipedia, namu.wiki | 간단한 정의와 배경 우선 |
| `general` | 기타 사이트 | 일반 문맥 설명 |

### 6.4 Tooltip UI

툴팁은 다음 상태를 지원해야 한다.

- loading 상태
- streaming text 표시
- 최종 설명 표시
- follow-up chip 표시
- 에러 메시지 표시
- API key 미설정 시 popup 열기 버튼 표시
- close 버튼
- 커서가 원래 위치에서 일정 거리 이상 멀어지면 자동 닫기
- `Escape` 키로 닫기

### 6.5 Follow-up Chip

초기 설명 후 token type별 chip을 노출한다.

| Token Type | Chip |
|---|---|
| `word` | 번역, 어원, 예문, 더 깊게, 기억, 이 글에서 |
| `cjk` | 번역, 구성, 한자어, 기억, 이 글에서 |
| `abbrev` | 풀어쓰기, 더 깊게, 기억, 이 글에서 |
| `named_entity` | 이 글에서, 다른 맥락, 기억 |
| `number` | 비교, 출처, 이 글에서 |
| `sentence` | 번역, 핵심, 숨은 전제, 더 깊게 |

Chip을 클릭하면 같은 token과 context를 기반으로 sub-intent 설명을 다시 요청한다.

### 6.6 API 연동

현재 API provider는 Groq이다.

- Endpoint: `https://api.groq.com/openai/v1/chat/completions`
- Model: `llama-3.3-70b-versatile`
- Mode: streaming
- 인증: 사용자가 popup에서 입력한 Groq API key

응답 token 제한:

- `deep` intent: 200 tokens
- `sentence`: 120 tokens
- 일반 token: 80 tokens

### 6.7 Cache

동일 페이지 host, token, sub-intent 조합은 session cache를 사용한다.

- 저장소: `chrome.storage.session`
- TTL: 5분
- Key 형식: `{pageHostname}::{token}::{subIntent}`

### 6.8 Telemetry

사용 흐름 개선을 위해 local telemetry를 저장한다.

저장 이벤트:

- `hover_triggered`
- `response_latency_ms`
- `response_received`
- `chip_clicked`

저장 위치:

- `chrome.storage.local._telemetry`

최대 저장 개수:

- 500개

### 6.9 Stats Page

통계 페이지는 최근 7일 기준으로 다음 정보를 보여준다.

- hover trigger 수
- chip click rate
- response latency p50, p95
- 일별 hover 수
- token type 분포
- telemetry 초기화 버튼

## 7. 비기능 요구사항

### 7.1 성능

- hover 감지는 페이지 스크롤과 마우스 이동을 과도하게 방해하지 않아야 한다.
- API 요청 중 새 tooltip이 열리면 이전 streaming port를 중단해야 한다.
- cache hit 시 API 요청 없이 즉시 결과를 표시해야 한다.

### 7.2 안정성

- API key가 없으면 명확한 에러와 설정 이동 버튼을 보여준다.
- 인증 오류, rate limit, offline 상태를 구분해 표시한다.
- content script와 background port 연결이 끊겨도 페이지가 깨지지 않아야 한다.

### 7.3 개인정보

- API key는 `chrome.storage.local`에 저장된다.
- telemetry는 local storage에만 저장된다.
- 현재 구현은 별도 서버를 사용하지 않는다.
- 설명 요청 시 선택 token과 일부 주변 문맥이 Groq API로 전송된다. **이 전송 범위를 사용자에게 명시해야 한다.**

### 7.4 접근성 및 사용성

- tooltip은 읽는 영역을 지나치게 가리지 않아야 한다.
- 사용자는 popup에서 extension을 끌 수 있어야 한다.
- dwell time은 0.5초부터 3초까지 조정 가능해야 한다.

## 8. 현재 구현 범위

현재 코드 기준으로 구현된 범위:

- Chrome Extension Manifest V3
- content script 기반 hover, selection 감지
- token classification
- context extraction
- tooltip rendering
- follow-up chip
- background service worker
- Groq streaming API 연동
- session cache
- local telemetry
- popup 설정 UI
- stats page

## 9. 제외 범위

현재 범위에 포함하지 않는다.

- 사용자 계정 시스템
- 서버 저장소
- 여러 AI provider 선택
- PDF, YouTube caption, canvas 기반 텍스트의 완전한 지원
- 결제 또는 구독
- 팀 공유 기능
- 사용자의 학습 기록을 장기 저장하는 기능

## 10. 리스크와 개선 필요 사항

### 10.1 포지셔닝 리스크 (가장 중요)

problem-deepdive 결론: **"아무 단어나 풀어주는 범용 소비자 도구"는 무료·포화·결제자 없음 시장이다.** 살아있는 문제는 *모호한 용어의 문맥 기반 해석을 흐름 끊김 없이* 푸는 것이고, 돈은 **잘못된 추측이 비용으로 이어지는 버티컬**(개발 도구, 임상/금융/법률)에 있다.

- 단기: 소비자 확장은 **wedge/유입 깔때기**로 보고, "모호 약어 문맥 해석"을 가장 날카로운 데모로 만든다.
- 중기: 결제자(사용자) ≠ 수혜자(사용자) 구조를 분리. 현실적 결제자는 온보딩 비용(60% 자가학습)·실수 비용(40% 실수율)을 떠안는 **고용주(B2B)** 또는 문서 플랫폼.

### 10.2 텍스트 감지 한계

`document.caretRangeFromPoint`와 DOM 텍스트 기반 감지이므로, canvas, 이미지, 일부 PDF viewer, 복잡한 shadow DOM에서는 작동하지 않을 수 있다.

### 10.3 API 비용과 rate limit

hover 기반 요청은 사용자가 의도하지 않은 API 호출을 만들 수 있다. dwell time, cache, enable toggle이 비용 관리에 중요하다.

### 10.4 답변 품질

짧은 prompt와 낮은 token limit 때문에 일부 설명이 너무 단순하거나 문맥을 놓칠 수 있다. **모호 약어에서 잘못된 뜻을 자신 있게 주면(40% 실수율 재현) 제품 신뢰가 무너진다** — 불확실하면 "이 글 기준으로는 X로 보임"처럼 문맥 한정 표현을 쓰도록 prompt를 설계한다.

### 10.5 인코딩 및 표시 문자열 관리

현재 일부 UI 문자열이 깨져 보일 수 있다. 제품 출시 전 한국어 UI copy와 source encoding을 정리해야 한다.

### 10.6 보안

API key가 local storage에 저장된다. 민감도는 낮지만, key masking, 삭제 기능, 권한 최소화를 명확히 해야 한다.

## 11. 다음 개발 우선순위

1. 깨진 한국어 UI copy 정리
2. 모호 약어(`abbrev`/`named_entity`) 문맥 해석 품질을 핵심 데모로 강화 + 불확실성 표현 prompt
3. README 또는 설치 가이드 보강
4. API key 삭제 버튼 추가
5. stats page 문구 정리 + "모호 토큰 비중" 지표 추가
6. PDF.js textLayer, YouTube caption 같은 특수 DOM 지원
7. domain inference rule 확장
8. user-controlled context 전송 범위 표시
9. 기억 chip을 실제 저장 기능으로 확장
10. 단어 재방문 시 설명 반복을 줄이는 UX 개선
11. Chrome Web Store 배포용 privacy policy 작성

## 12. MVP 완료 기준

MVP는 다음 조건을 만족하면 완료로 본다.

- Extension을 unpacked로 설치할 수 있다.
- API key 저장 후 일반 웹페이지에서 hover 설명이 동작한다.
- 선택 텍스트 설명이 동작한다.
- follow-up chip이 동작한다.
- 모호한 약어를 도메인이 다른 두 페이지에서 hover하면 서로 다른(문맥에 맞는) 설명이 나온다.
- API key 없음, 인증 실패, rate limit 상황에서 에러가 표시된다.
- popup에서 dwell time과 on/off 설정이 동작한다.
- stats page에서 최근 사용 데이터가 표시된다.
- 주요 UI 문자열이 깨지지 않는다.

---

## 부록 A — 검증 가능한 한 문장 가설 (인터뷰로 깨야 함)

> 비원어민이거나 새 도메인에 들어온 지식 노동자는 모호한 약어에 대해 빠른 검색을 신뢰하지 못한다. 일반 사전·검색이 뜻을 좌우하는 문맥에 눈이 멀어 있기 때문이다. 그래서 그들은 찾는 대신 기억에서 추측하고, 그 추측은 조용히 틀려서 나중에 버그·실수·오해로만 드러난다.

10번의 인터뷰가 이 문장을 바꾸지 못하면, 그것이 진짜 문제다. 그리고 핵심은 "사람들이 뜻을 더 빨리 원한다"가 아니라 **"정확한 뜻이 문맥에 잠겨 있고, 사람들은 그걸 꺼내려고 문맥 이동 비용을 치르지 않는다"**이다.

## 부록 B — 출처

- 직장 약어 설문: WorkLife, Quartz
- 약어 모호성(81%/16의미, 33%): PMC1560669, PMC10932973
- hover/popup 사전 확장 현황: WindowsReport, BrightCoding (2025/26)
- ChatGPT 용어 정의 정확도: PubMed 39931624
- 비원어민/언어장벽 인력 비중: 365Talents
