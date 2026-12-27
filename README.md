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

첫 학습 화면에서 `GET /api/study-page`로 공개 목록과 본문을 받아 검색과 공유 주소에 사용할 색인을 메모리에 구성합니다. 공개 요청에는 쿠키와 토큰을 보내지 않습니다. 캐시가 만료되면 파트별 목록이나 개별 페이지를 다시 조회합니다. 등록과 수정에는 관리자 권한이 필요합니다. 새 글을 정규 과정에 넣을 때는 `curriculum.ts`와 `review.ts`에서 과정과 순서를 지정합니다.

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

공개 목록의 `result_data` 배열을 프로젝트 밖의 JSON 파일에 저장하면 `STUDY_CATALOG_FILE=/path/to/public-rows.json npm test`로 전체 글의 렌더링, 실습, 확인 문제와 용어 연결도 검증합니다.

운영 반영 전 [배포 가이드](deploy/README.md)에서 Nginx 접근 제어와 OAuth 설정을 확인하세요. [편집기](public/monaco-notices.txt)와 [실행기](public/code-licenses.txt) 라이선스 고지도 함께 배포합니다.
