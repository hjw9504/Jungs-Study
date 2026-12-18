# Jungs Tech

공부 기록과 기술 면접 자료를 살펴보고, 메모부터 지원 공고와 이력서까지 한곳에서 관리하는 React 앱입니다.

[빠른 시작](#빠른-시작) · [폴더 구조](#폴더-구조) · [환경 설정](#환경-설정) · [로그인과 데이터 저장](#로그인과-데이터-저장) · [배포 가이드](deploy/README.md)

## 기술면접 백과 v5

15개 영역의 72개 주제를 검색하고 학습 완료 여부와 북마크를 기록할 수 있습니다. 면접 직전에는 **1분 복습**에서 기술 선택 기준을 정리한 요약표 11개를 확인하세요.

- 새 영역은 분산 시스템·MSA, 모니터링, 테스트·성능 검증, 소프트웨어 아키텍처, 장애 대응입니다.
- **기술면접 백과 → v5 원문**에서 참고 문서와 기술 검토 변경 이력을 볼 수 있습니다.

공부 글 작성·수정·삭제와 채용 공고·이력서 관리는 `ADMIN` 계정에만 표시됩니다. 개인 메모는 모든 로그인 사용자가 작성할 수 있습니다.

## 읽기 설정

글을 열고 상단의 **가가** 버튼을 누르면 글자 크기(기본 18px, 16~22px)와 라이트·세피아·다크 테마를 선택할 수 있습니다. 선택은 브라우저에 저장됩니다.

**집중 모드**에서는 상단 메뉴와 사이드바가 사라지고 메모와 학습 완료 버튼이 본문 아래로 이동합니다. 집중 해제 버튼이나 `Esc`로 돌아올 수 있습니다. 읽기 설정이 열려 있으면 `Esc`로 설정부터 닫습니다.

## 빠른 시작

프로젝트 루트에서 의존성을 설치하고 개발 서버를 실행합니다.

```bash
npm ci --legacy-peer-deps
npm start
```

[localhost:3000](http://localhost:3000)에서 로그인하세요. 기본 설정으로 실행할 수 있습니다. [Jungs-Study.html](Jungs-Study.html)은 개발 서버로 연결되는 안내 페이지입니다.

| 명령어 | 용도 |
| --- | --- |
| `npm start` 또는 `npm run dev` | 개발 서버 실행 |
| `npm test` | 화면, 세션, 모의 소셜 로그인, 테마 테스트 |
| `node --test deploy/study-access.test.mjs` | 서버의 학습 자료 접근 제어 테스트 |
| `PUBLIC_URL=. npm run build` | 하위 경로에서 제공할 운영 빌드 생성 |
| `npm run deploy` | 빌드 후 운영 서버에 배포하고 응답 확인 |

## 폴더 구조

```text
├── deploy/             배포 스크립트, Nginx 설정 및 접근 제어 테스트
├── env/                환경별 설정 파일
├── public/             HTML 진입점과 정적 파일
├── scripts/            환경 파일 경로 설정 및 React 명령 실행
└── src/
    ├── app/            로그인 상태에 따른 화면 전환과 통합 테스트
    ├── components/     공용 대화상자와 테마 버튼
    ├── features/
    │   ├── auth/       로그인 화면, 세션, 소셜 로그인
    │   ├── career/     채용 공고와 이력서 관리
    │   ├── memos/      메모 조회와 저장
    │   └── study/      공부 화면, 편집기, 탐색 기록
    │       └── data/   기술 면접 백과와 가이드 원본
    ├── styles/         전역 스타일
    ├── index.js        React 앱 진입점
    └── setupProxy.js   개발 서버의 API 프록시
```

공부 화면은 [Study.js](src/features/study/Study.js), 탭과 파트 구성은 [library.js](src/features/study/library.js)에서 수정합니다. 학습 자료는 [interview.json](src/features/study/data/interview.json)과 [guide.json](src/features/study/data/guide.json)에 있습니다.

## 환경 설정

[env/.env.production](env/.env.production)은 운영 빌드에서 자동으로 읽습니다. 개발용 API 서버를 변경하려면 `env/.env.local`에 아래와 같이 입력하고 개발 서버를 다시 시작하세요.

```dotenv
STUDY_API_TARGET=http://localhost:8080
```

| 변수 | 기본값 또는 운영 설정값 | 용도 |
| --- | --- | --- |
| `STUDY_API_TARGET` | `https://jungs-auth.dev/api` | 개발 서버가 `/api` 요청을 전달할 주소 |
| `REACT_APP_AUTH_SERVER` | `/api` | 소셜 로그인 시작 경로의 기본 주소 |
| `GENERATE_SOURCEMAP` | `false` | 운영 빌드의 소스 맵 생성 여부 |

기존에 루트에 개인 설정 파일을 두었다면 같은 이름으로 `env/` 아래에 옮기세요. `.env.local`은 Git에서 제외되며 테스트에서는 읽지 않습니다. `REACT_APP_`으로 시작하는 값은 브라우저에 공개되므로 비밀 키를 넣지 마세요.

## 로그인과 데이터 저장

로그인 후 학습 자료를 불러옵니다. 기존 `interview.html` 주소로 들어와도 로그인 확인을 거칩니다.

- **아이디 로그인**은 `/api/user/login`을 사용합니다. 같은 도메인의 기존 React 앱과 로그인·로그아웃 쿠키를 공유합니다.
- **세션**은 `/api/token/verify`로 확인하고 만료 전에 `/api/token/refresh`로 갱신합니다.
- **카카오·네이버·구글 로그인**은 [운영 사이트](https://jungs-auth.dev/jungs-study/)에서 시작하고 완료합니다. 로컬에서 눌러도 운영 사이트로 이동합니다. 이미 연결된 계정만 사용할 수 있습니다.

| 저장 위치 | 저장 항목 |
| --- | --- |
| 서버 `/api/memo` | 메모와 공부 파트 이름(`category`) |
| 서버 `/api/my-career` | 채용 공고 |
| 브라우저 `localStorage` | 회원별 공부 글, 메모와 원문의 연결 정보, 북마크, 진도, 이력서 |

기존 브라우저 메모와 공고는 수정 후 저장할 때 서버로 옮깁니다. 이때 연결된 이력서의 공고 번호도 갱신합니다. 게스트 기록은 표시하지 않습니다.

**브라우저 데이터는 사이트 데이터를 지우면 삭제되며 다른 도메인으로 자동 이전되지 않습니다.** 공유 기기에서는 민감한 정보를 저장하지 마세요.

테마는 처음에 기기 설정을 따릅니다. 상단의 해·달 버튼으로 변경하면 브라우저에 선택을 저장합니다.

## 배포

학습 자료의 직접 다운로드를 제한하려면 서버에서 접근 제어를 설정해야 합니다. 배포 전 [Nginx 설정과 배포 순서](deploy/README.md)를 확인하세요.
