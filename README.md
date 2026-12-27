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

**코드 노트**에서 Java 기초 문법과 JavaScript를 브라우저 안에서 실행합니다. 실행 단축키는 Ctrl 또는 ⌘ + Enter입니다. 코드와 메모는 새로고침하거나 로그아웃하면 사라집니다. 실행 한도는 브라우저 프로필과 계정별로 두 언어 합산 10회이며, 현재는 로컬 저장소에서 관리합니다.

## 검증과 배포

| 명령어 | 용도 |
| --- | --- |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm test` | 앱과 API 모의 테스트 |
| `node --test deploy/study-access.test.mjs` | 회원 전용 파일 접근 제어 테스트 |
| `PUBLIC_URL=/ npm run build` | 운영용 정적 파일 생성 |

운영 반영 전 [배포 가이드](deploy/README.md)에서 Nginx 접근 제어와 OAuth 설정을 확인하세요. [편집기](public/monaco-notices.txt)와 [실행기](public/code-licenses.txt) 라이선스 고지도 함께 배포합니다.
