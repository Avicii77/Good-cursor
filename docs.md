# GazeAI 개발 문서

## 1. 개요

GazeAI는 Chrome Extension Manifest V3 기반의 웹페이지 인라인 설명 도구다. 사용자가 텍스트 위에 커서를 머물리거나 텍스트를 드래그하면 content script가 token과 **주변 문맥**을 수집하고, background service worker가 Groq API를 호출해 짧은 설명을 streaming으로 받아 tooltip에 표시한다.

설계 의도(자세한 배경은 `PRD.md` 참조): 단순한 "사전 조회"가 아니라 **모호한 약어·고유명사를 지금 읽는 문맥에 맞게 해석**하는 것이 제품의 핵심 가치다. 따라서 token 감지(`lib/token.js`)와 문맥 추출, 도메인 추론(`background.js`의 `inferDomain`)이 단순 정의 조회보다 우선순위가 높은 모듈이다. 코드를 수정할 때 이 두 경로의 정확도를 우선 고려한다.

## 2. 파일 구조

```text
cursor/
  manifest.json        Chrome Extension 설정
  background.js        service worker, Groq API 호출, prompt 생성, cache 처리
  content.js           content script 진입점, tooltip 요청 흐름 제어
  popup.html           extension popup UI
  popup.js             API key, dwell time, on/off 설정
  stats.html           telemetry 통계 페이지
  stats.js             통계 계산 및 렌더링
  styles.css           페이지 tooltip 스타일
  PRD.md               제품 요구사항 문서
  docs.md              개발 문서
  lib/
    api.js             Groq streaming fetch wrapper
    cache.js           chrome.storage.session 기반 5분 cache
    dwell.js           hover dwell, selection, reread 감지
    prompt.js          domain/token/subIntent별 prompt와 chip 정의
    telemetry.js       chrome.storage.local telemetry helper
    token.js           token detection, token classification, context extraction
    tooltip.js         tooltip DOM 생성, 위치 계산, chip listener
```

## 3. 설치 및 실행

### 3.1 Chrome에서 unpacked extension으로 로드

1. Chrome 주소창에서 `chrome://extensions` 접속
2. 오른쪽 위 `개발자 모드` 활성화
3. `압축해제된 확장 프로그램을 로드합니다` 클릭
4. `C:\Users\ummdd\OneDrive\Desktop\program\cursor` 폴더 선택
5. 확장 프로그램 아이콘을 눌러 popup 열기
6. Groq API Key 입력 후 저장

### 3.2 기본 사용법

1. 일반 웹페이지를 연다.
2. 단어 위에 커서를 약 1.5초 머무른다.
3. tooltip이 뜨면 설명을 확인한다.
4. 더 필요한 설명은 chip을 클릭한다.
5. 문장 또는 긴 텍스트는 드래그해서 선택하면 설명이 뜬다.

## 4. 권한

`manifest.json` 기준 권한:

| Permission | 사용 목적 |
|---|---|
| `storage` | API key, dwell time, on/off, telemetry, cache 저장 |
| `activeTab` | 현재 탭에서 popup 또는 extension 동작 지원 |

Content script는 `<all_urls>`에 주입된다.

## 5. 전체 동작 흐름

```text
사용자 hover 또는 selection
  -> lib/dwell.js
  -> CustomEvent(gazeai:dwell 또는 gazeai:selection)
  -> content.js
  -> lib/token.js에서 token/context 추출
  -> chrome.runtime.connect({ name: "explain" })
  -> background.js handleExplain()
  -> lib/prompt.js buildPrompt()
  -> lib/api.js streamGroq()
  -> CHUNK message streaming
  -> content.js tooltip update
  -> DONE message 후 chip 표시
```

## 6. 주요 모듈 설명

### 6.1 `manifest.json`

Chrome Extension의 기본 정보를 정의한다.

- `manifest_version`: 3
- `name`: GazeAI
- `version`: 0.3.1
- `background.service_worker`: `background.js`
- `content_scripts`: token, tooltip, dwell helper와 `content.js` 주입
- `action.default_popup`: `popup.html`

### 6.2 `content.js`

Content script의 중심 제어 파일이다.

주요 역할:

- `gazeai:dwell` 이벤트 수신
- `gazeai:selection` 이벤트 수신
- token, token type, context, pageHostname을 payload로 구성
- background service worker와 port 연결
- streaming chunk를 tooltip에 반영
- chip click 시 subIntent 요청
- local telemetry 일부 기록

중요 함수:

- `sendExplain(payload, handlers)`
- `triggerExplain({ token, tokenType, context, isRevisit, x, y })`
- `onChipClick(subIntent)`
- `errorHtml(error, code)`

### 6.3 `background.js`

Service worker로 실행된다.

주요 역할:

- `chrome.runtime.onConnect`에서 explain port 처리
- domain inference
- cache hit 처리
- Groq API key 확인
- prompt 생성
- Groq streaming 응답을 content script로 전달
- API error를 사용자용 code로 변환
- telemetry 기록

중요 함수:

- `inferDomain(hostname)`
- `handleExplain(payload, port)`

### 6.4 `lib/token.js`

페이지 위 텍스트 감지와 분류를 담당한다.

주요 역할:

- CJK 문자 감지
- token character 판정
- token type 분류
- 커서가 텍스트 위에 있는지 확인
- hover 위치의 token 추출
- content element 추출
- 선택 영역 주변 context 추출

token type:

- `word`
- `cjk`
- `abbrev`
- `named_entity`
- `number`
- `sentence`

### 6.5 `lib/dwell.js`

사용자의 hover와 selection trigger를 만든다.

기본 상수:

| 값 | 의미 |
|---|---|
| `DEFAULT_DWELL = 1500` | 기본 hover 대기 시간 |
| `REVISIT_DWELL = 400` | 다시 읽는 위치의 짧은 대기 시간 |
| `MOVE_THRESHOLD = 8` | 마우스 이동 감지 최소 거리 |
| `AUTO_CLOSE_DIST = 120` | tooltip 자동 닫힘 거리 |
| `REREAD_RADIUS = 130` | 재방문 위치 반경 |
| `REREAD_WINDOW = 45000` | 재방문 판단 시간 |
| `REREAD_MIN_TRAVEL = 200` | 재방문으로 보기 위한 이동 거리 |

이벤트:

- `mousemove`: dwell timer 시작
- `mouseup`: 선택 텍스트 설명 요청
- `keydown Escape`: tooltip 닫기
- `chrome.storage.onChanged`: dwell time, enabled 변경 반영

### 6.6 `lib/tooltip.js`

페이지에 표시되는 tooltip DOM을 생성하고 관리한다.

주요 역할:

- tooltip 생성 및 제거
- viewport 안에서 위치 계산
- loading 상태 표시
- chip HTML 생성
- chip listener 연결
- close 버튼 처리

### 6.7 `lib/prompt.js`

AI prompt와 follow-up chip 정의 파일이다.

주요 export:

- `buildPrompt({ domain, tokenType, isRevisit, subIntent })`
- `buildSubPrompt(subIntent)`
- `CHIPS`
- `CHIP_LABEL`

Prompt는 domain, token type, revisit 여부, subIntent에 따라 달라진다.

### 6.8 `lib/api.js`

Groq streaming API wrapper다.

요청 형태:

- Method: `POST`
- URL: `https://api.groq.com/openai/v1/chat/completions`
- Model: `llama-3.3-70b-versatile`
- Stream: `true`

응답 처리:

- `ReadableStream` reader 사용
- SSE `data:` line 파싱
- `[DONE]` 수신 시 종료
- delta content를 async generator로 yield

### 6.9 `lib/cache.js`

설명 응답을 session cache에 저장한다.

설정:

- TTL: 5분
- 저장소: `chrome.storage.session`
- 저장 key: `_cache`

### 6.10 `lib/telemetry.js`

local telemetry helper다.

저장 위치:

- `chrome.storage.local._telemetry`

최대 이벤트:

- 500개

## 7. 저장 데이터

### 7.1 사용자 설정

| Key | 저장 위치 | 설명 |
|---|---|---|
| `apiKey` | `chrome.storage.local` | Groq API Key |
| `dwellTime` | `chrome.storage.local` | hover 대기 시간 |
| `enabled` | `chrome.storage.local` | extension 활성화 여부 |

### 7.2 Cache

| Key | 저장 위치 | 설명 |
|---|---|---|
| `_cache` | `chrome.storage.session` | 최근 설명 응답 cache |

### 7.3 Telemetry

| Key | 저장 위치 | 설명 |
|---|---|---|
| `_telemetry` | `chrome.storage.local` | 최근 500개 사용 이벤트 |

## 8. 메시지 프로토콜

### 8.1 Content to Background

Port 이름:

```js
chrome.runtime.connect({ name: 'explain' })
```

요청 메시지:

```js
{
  type: 'EXPLAIN',
  payload: {
    token,
    tokenType,
    context,
    isRevisit,
    pageHostname,
    pageTitle,
    subIntent
  }
}
```

### 8.2 Background to Content

Streaming chunk:

```js
{ type: 'CHUNK', chunk }
```

완료:

```js
{ type: 'DONE', text, chips, chipLabels }
```

에러:

```js
{ type: 'ERROR', error, code }
```

에러 code:

- `NO_KEY`
- `AUTH_ERROR`
- `RATE_LIMIT`
- `OFFLINE`
- `EMPTY`
- `API_ERROR`
- `DISCONNECT`

## 9. Prompt 동작

### 9.1 Domain별 prompt hint

`background.js`의 `inferDomain()`이 hostname으로 domain을 추론한다.

대표 rule:

- 개발 사이트: `code`
- 학술 사이트: `academic`
- 뉴스 사이트: `news`
- 문서 도구: `doc`
- 위키 사이트: `wiki`
- 그 외: `general`

### 9.2 Token type별 prompt

`buildPrompt()`는 token type에 따라 응답 형식을 바꾼다.

예시:

- `sentence`: 번역문 중심
- `number`: 숫자 읽기와 단위 설명
- `abbrev`: 약어 확장
- `named_entity`: 글 안에서 무엇인지 설명
- `word`: 짧은 한국어 설명

### 9.3 SubIntent

Chip 클릭 시 `subIntent`가 포함된다.

예시:

- `translate`
- `etymology`
- `example`
- `deep`
- `remember`
- `role`
- `core`
- `premise`
- `compare`
- `source`

## 10. 통계 페이지

`stats.html`과 `stats.js`는 `_telemetry` 데이터를 읽어 최근 7일 사용량을 렌더링한다.

표시 항목:

- 최근 7일 hover 수
- chip click rate
- latency p50
- 일별 hover table
- token type 분포
- latency p50, p95

초기화:

- `clearBtn` 클릭 시 `_telemetry` 삭제

## 11. 알려진 이슈

현재 코드 분석 기준으로 주의해야 할 점이다.

1. 일부 한국어 UI 문자열이 깨져 보일 수 있다.
2. text detection은 일반 DOM 텍스트 중심이라 PDF, canvas, shadow DOM에는 제한이 있다.
3. API key는 저장되지만 삭제 버튼은 없다.
4. Groq provider와 model이 코드에 고정되어 있다.
5. context가 외부 API로 전송되므로 사용자에게 고지 문구가 필요하다.
6. `activeTab` 권한이 실제로 필요한지 재검토할 수 있다.
7. telemetry는 local에 저장되지만 UI에서 어떤 데이터가 저장되는지 설명이 부족하다.
8. 모호한 약어(`abbrev`/`named_entity`)에 대해 문맥과 무관한 뜻을 자신 있게 출력하면 제품 신뢰가 무너진다. 불확실하면 "이 글 기준으로는 X로 보임"처럼 문맥 한정 표현을 쓰도록 `lib/prompt.js`의 prompt를 설계해야 한다. (배경: PRD 2.1, 10.4)

## 12. 개발 체크리스트

새 기능을 수정할 때 확인할 항목:

- `manifest.json`이 유효한 JSON인지 확인
- content script 로드 순서가 맞는지 확인
- `node --check`로 JS syntax 확인
- API key 미설정 상태에서 tooltip 에러가 정상 표시되는지 확인
- hover trigger와 selection trigger가 모두 동작하는지 확인
- chip click이 기존 tooltip을 갱신하는지 확인
- cache hit 시 full text가 정상 표시되는지 확인
- stats page가 `_telemetry` 없는 상태에서도 깨지지 않는지 확인

확인 명령 예시:

```powershell
node --check .\background.js
node --check .\content.js
node --check .\popup.js
node --check .\stats.js
```

Manifest 확인:

```powershell
node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8')); console.log('manifest ok')"
```

## 13. 배포 전 체크리스트

- 모든 한국어 UI copy 복구
- extension icon 추가
- Chrome Web Store용 description 작성
- privacy policy 작성
- API key 저장 방식 안내
- Groq API 장애 시 fallback copy 정리
- README 작성
- 주요 사이트에서 수동 테스트
- 불필요한 console log 제거
- telemetry opt-out 또는 설명 추가

## 14. 향후 개선 방향

1. UI 문자열을 별도 constants 파일로 분리
2. prompt 문자열을 한국어 원문으로 복구
3. API provider 추상화
4. PDF.js textLayer 지원
5. YouTube caption hover 지원
6. 단어장 또는 기억 목록 기능 추가
7. domain별 prompt 품질 테스트셋 작성
8. hover 오작동을 줄이는 trigger sensitivity 개선
9. 사용자에게 전송 context preview 제공
10. popup에서 cache와 telemetry 삭제 기능 추가
