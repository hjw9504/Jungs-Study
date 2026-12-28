# Jungs Tech

기술 면접을 준비하며 글을 읽고, 코드를 실행하고, 학습 기록을 관리하는 React + TypeScript 앱입니다.

## 로컬 실행

```bash
npm ci
npm start
```

[localhost:3000](http://localhost:3000)에서 확인하세요. **기본 개발 서버는 운영 API로 요청을 보냅니다.** 로컬 백엔드를 사용하려면 시작 전에 `env/.env.local`을 만드세요.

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

### 기술면접 백과와 개발 용어

프론트엔드 · 풀스택 파트는 `/frontend`, 관련 용어는 `/glossary/frontend`에서 엽니다. 메모 앱을 예제로 HTML·CSS·JavaScript부터 React, Spring API 연동, DB 저장, 테스트와 배포까지 학습합니다.

첫 학습 화면에서 `GET /api/study-page?page=0&size=8`로 공개 목록을 조회합니다. 페이징 응답이면 현재 화면에 필요한 글과 용어를 `?categoryId=20&page=0&size=8` 형식으로 요청합니다. API는 글과 용어를 최신순으로 섞어 반환하므로 화면의 학습 순서에 맞는 항목이 모일 때까지 다음 서버 페이지를 읽습니다. 화면은 1페이지부터 시작하며 최대 8개씩 표시합니다. 이미 받은 페이지와 진행 중인 동일 요청을 재사용합니다. 기존 배열 응답도 지원합니다.

검색어를 입력하면 250ms 후 선택한 분류의 요약을 100건씩 받아 검색합니다. 통합 검색과 전체 목록 검색은 전체 분류를 대상으로 합니다. 모의 면접 필터도 제목을 확인하기 위해 해당 범위의 요약을 가져옵니다.

 목록에는 제목, 요약, 태그 등을 표시하고 글이나 용어를 열 때 `GET /api/study-page/{pageId}`로 본문을 가져옵니다. 홈의 오늘의 면접 질문은 화면에 들어올 때 한 건만 조회합니다. 목록과 상세 응답은 5분 동안 메모리에 보관합니다. 본문이 포함된 이전 목록 응답도 지원합니다. 공개 목록 요청에는 쿠키와 토큰을 보내지 않으며 등록과 수정은 관리자만 할 수 있습니다.

`StudyPageSummary`에는 글 유형과 학습 ID가 없어 `src/features/study/data/pageLinks.ts`에서 기존 페이지 번호, 공유 주소, 학습 기록, 용어 연결과 실습 여부를 관리합니다. 제목과 본문은 저장하지 않습니다. 정규 과정에 새 글이나 용어를 추가하면 연결 정보를 갱신하세요. 과정과 순서는 `curriculum.ts`와 `review.ts`에서 지정합니다. 용어 목록은 태그의 첫 두 값에서 영문명과 약어를 읽습니다. 본문과 별칭은 상세 조회 후 캐시에 있는 동안 검색에 포함됩니다.

DOM 구조와 노드 탐색은 `/frontend/274`에서 실습할 수 있습니다. 관련 용어 `/glossary/frontend/285`에서도 실습으로 이동할 수 있습니다.

V5 원문은 297번 페이지입니다. 스크립트가 포함되어 있어 검토한 HTML의 SHA-256 값과 일치할 때만 표시합니다.

**코드 노트**에서 Java 기초 문법과 JavaScript를 브라우저 안에서 실행합니다. 실행 단축키는 Ctrl 또는 ⌘ + Enter입니다. 코드와 메모는 새로고침하거나 로그아웃하면 사라집니다. 실행 한도는 브라우저 프로필과 계정별로 두 언어 합산 10회이며, 현재는 로컬 저장소에서 관리합니다.

## 검증과 배포

| 명령어 | 용도 |
| --- | --- |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm test` | 앱과 API 모의 테스트 |
| `node --test deploy/study-access.test.mjs` | 회원 전용 파일 접근 제어 테스트 |
| `PUBLIC_URL=/ npm run build` | 운영용 정적 파일 생성 |

상세 응답을 모은 배열(또는 본문이 포함된 이전 공개 목록의 `result_data`)을 프로젝트 밖의 JSON 파일에 저장하면 `STUDY_CATALOG_FILE=/path/to/public-rows.json npm test`로 전체 글의 렌더링, 실습, 확인 문제와 용어 연결도 검증합니다. 실제 요약 목록으로 검증하려면 새 목록 API의 `result_data` 배열 경로를 `STUDY_SUMMARY_FILE`에 지정합니다.

운영 반영 전 [배포 가이드](deploy/README.md)에서 Nginx 접근 제어와 OAuth 설정을 확인하세요. [편집기](public/monaco-notices.txt)와 [실행기](public/code-licenses.txt) 라이선스 고지도 함께 배포합니다.
