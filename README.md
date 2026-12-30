# Jungs Tech

기술 면접을 준비하며 글을 읽고, 코드를 실행하고, 학습 기록을 관리하는 React + TypeScript 앱입니다.

## 로컬 실행

```bash
npm ci
npm start
```

[localhost:3000](http://localhost:3000)에서 확인하세요. 개발 서버는 기본적으로 `/api/*` 요청을 `https://jungs-auth.dev/api/*`로 전달합니다. 로컬에서 저장하거나 삭제한 데이터도 운영에 반영됩니다. 운영 패스키는 [운영 사이트의 내 정보](https://jungs-auth.dev/account)에서 등록하세요.

로컬 백엔드를 사용하려면 시작 전에 `env/.env.local`을 만드세요.

```dotenv
STUDY_API_TARGET=http://localhost:8080
```

환경 변수를 바꾸면 개발 서버를 다시 시작하세요. `REACT_APP_` 변수는 브라우저에 공개되므로 비밀값을 넣지 마세요.

## 주요 화면

| 접근 권한 | 화면과 경로 |
| --- | --- |
| 공개 | 홈 `/` · 기술면접 백과 `/interview` · 개발 용어 `/glossary` |
| 회원 | 코드 노트 `/code` · 내 학습 `/learning` · 메모 `/memo` · 내 정보 `/account` |
| 관리자 | 채용 공고 `/career` · 이력서 준비 `/profile` |

글 주소는 `/:slug/:pageId`, 용어 주소는 `/glossary/:slug/:pageId`입니다. 예를 들어 `/cs/14`로 글을 바로 열 수 있습니다.

상세 주소로 접속하거나 로그인 후 글로 돌아오면 페이지 번호로 본문을 바로 조회합니다. 전체 목록을 먼저 받을 필요가 없습니다. 일반 로그인과 간편 로그인 모두 같은 탭에서 읽던 글이나 용어로 돌아옵니다. 스크롤 위치와 펼친 구역은 `sessionStorage`에 최대 10분간 유효한 정보로 저장하고, 같은 주소의 본문이 표시되면 한 번 복원한 뒤 삭제합니다. 글이 삭제된 경우 안내에서 해당 파트 목록으로 이동할 수 있습니다.

### 기술면접 백과와 개발 용어

| 학습 주제 | 강의 | 관련 용어 |
| --- | --- | --- |
| 인증 · 보안 | FIDO2와 패스키 등록, 로그인, 기기 분실 시 복구 `/auth/71` | 패스키 `/glossary/auth/198` · WebAuthn `/glossary/auth/199` |
| 프론트엔드 · 풀스택 | DOM 구조와 노드 탐색, 이벤트 전파, 폼 제출 `/frontend/274` | 문서 객체 모델 `/glossary/frontend/285` |

패스키 강의에서는 FIDO2, WebAuthn, CTAP의 역할을 구분하고 브라우저와 서버가 주고받는 데이터를 등록과 로그인 실습에서 비교합니다. 휴대폰을 바꿨을 때 동기화형 패스키와 기기 종속형 패스키를 어떻게 사용하는지도 살펴봅니다.

프론트엔드 · 풀스택 과정은 `/frontend`, 관련 용어는 `/glossary/frontend`에서 엽니다. 메모 앱을 예제로 HTML·CSS·JavaScript부터 React, Spring API 연동, DB 저장, 테스트와 배포까지 학습합니다.

### 코드 노트

Java 기초 문법과 JavaScript를 브라우저 안에서 실행합니다. 실행 단축키는 Ctrl 또는 ⌘ + Enter입니다. 코드와 메모는 새로고침하거나 로그아웃하면 사라집니다. 실행 한도는 브라우저 프로필과 계정별로 두 언어 합산 10회이며, 현재는 로컬 저장소에서 관리합니다.

## 학습 콘텐츠 관리

글과 용어의 제목, 요약, 태그, 본문은 서버 DB에서 관리합니다. 프론트엔드는 API로 콘텐츠를 읽으며 별도의 콘텐츠 JSON 파일을 배포하지 않습니다.

| 작업 | API | 권한 |
| --- | --- | --- |
| 첫 목록 조회 | `GET /api/study-page?page=0&size=10` | 공개 |
| 분류별 조회 | `GET /api/study-page?categoryId=9&page=0&size=10` | 공개 |
| 상세 조회 | `GET /api/study-page/{pageId}` | 공개 글은 로그인 없이 조회 가능 |
| 글 등록 | `POST /api/study-page` | 관리자 |
| 글·용어 수정 | `PUT /api/study-page/{pageId}` | 관리자 |

### 기존 글이나 용어 수정하기

1. 상세 API로 최신 데이터를 확인합니다. 예를 들어 패스키 강의는 `GET /api/study-page/71`로 조회합니다.
2. 관리자 편집 화면에서 수정하거나 같은 주소에 `PUT`으로 `title`, `summary`, `tags`, `content`를 보냅니다. 본문을 편집할 때는 기존 학습 ID, 용어 연결 정보, 실습 등 변경 대상이 아닌 필드를 유지합니다. 용어의 첫 번째 태그는 영문명, 두 번째 태그는 약어입니다.
3. 저장 후 상세 API를 다시 조회하고 화면에서 본문과 관련 링크를 확인합니다. 연결된 용어는 별도 레코드이므로 설명을 바꿀 때 각 용어도 따로 수정합니다.

기존 글의 내용만 바꾸면 프론트엔드를 다시 배포할 필요가 없습니다. 단, 스크립트가 포함된 V5 원문(297번)은 검토한 HTML의 SHA-256 값과 일치할 때만 표시합니다.

### 정규 과정에 항목 추가하기

목록 응답 `StudyPageSummary`에는 글 유형과 학습 ID가 없습니다. 새 강의나 용어를 정규 과정에 연결할 때는 아래 파일도 확인합니다.

- [pageLinks.ts](src/features/study/data/pageLinks.ts)에서 서버 페이지 번호와 학습 ID, 기존 공유 주소용 ID, 관련 용어, 실습 여부를 연결합니다.
- [curriculum.ts](src/features/study/data/curriculum.ts)와 [review.ts](src/features/study/data/review.ts)에서 강의의 학습 단계와 파트별 읽기 순서, 난이도를 지정합니다.

### 목록 조회와 캐시

- **페이징** — API는 0페이지, 화면은 1페이지부터 시작합니다. 서버가 글과 용어를 최신순으로 섞어 보내므로 화면에 필요한 항목이 모일 때까지 분류별로 요약을 10건씩 추가 조회합니다. 백과와 용어 목록은 각각 한 화면에 최대 10개를 표시합니다. 기존 배열 응답도 지원합니다.
- **검색** — 페이징 응답을 사용할 때는 입력이 멈춘 뒤 250ms 후 선택한 분류의 요약을 100건씩 받아 브라우저에서 검색합니다. 통합 검색은 전체 분류를 조회합니다. 모의 면접 필터도 제목을 확인하기 위해 요약을 가져옵니다.
- **상세 조회** — 목록에는 제목, 요약, 태그를 사용합니다. 글이나 용어를 열 때 본문을 가져오며 홈의 오늘의 면접 질문은 화면에 들어올 때 한 건만 조회합니다.
- **캐시** — 목록과 상세 응답은 브라우저 메모리에서 5분간 재사용합니다. 같은 요청이 진행 중이면 그 결과를 함께 사용합니다. 외부에서 API로 수정한 내용이 바로 보이지 않으면 화면을 새로고침하세요.

구현은 [studyPages.ts](src/features/study/studyPages.ts)와 [pagedLists.ts](src/features/study/pagedLists.ts)에서 확인할 수 있습니다.

## 검증과 배포

| 명령어 | 용도 |
| --- | --- |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm test` | 앱과 API 모의 테스트 |
| `node --test deploy/study-access.test.mjs` | 회원 전용 파일 접근 제어 테스트 |
| `PUBLIC_URL=/ npm run build` | 운영용 정적 파일 생성 |

실제 공개 데이터로 렌더링과 검색을 검증하려면 프로젝트 밖에 테스트용 JSON 배열 두 개를 준비합니다. `STUDY_SUMMARY_FILE`에는 모든 페이지의 `result_data.content`를 하나로 합친 요약 배열을, `STUDY_CATALOG_FILE`에는 각 상세 응답의 `result_data`를 모은 배열을 사용합니다. 기존 목록 API가 배열을 반환하면 `result_data`를 그대로 요약 배열로 사용할 수 있습니다.

```bash
STUDY_SUMMARY_FILE=/path/to/summaries.json \
STUDY_CATALOG_FILE=/path/to/details.json \
npm test
```

운영 반영 전 [배포 가이드](deploy/README.md)에서 Nginx 접근 제어와 OAuth 설정을 확인하세요. [편집기](public/monaco-notices.txt)와 [실행기](public/code-licenses.txt) 라이선스 고지도 함께 배포합니다.
