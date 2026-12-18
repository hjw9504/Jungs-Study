# Jungs Study

로그인한 사용자가 공부 글, 기술면접 백과, 메모와 취업 준비를 관리하는 React 앱입니다.

## 실행

새 환경에서는 `npm ci --legacy-peer-deps`로 설치하고 `npm start`로 실행합니다. 로컬 주소는 http://localhost:3000 입니다. Jungs-Study.html은 개발 서버를 여는 안내 페이지입니다. 학습 자료가 들어 있는 오프라인 HTML을 생성하지 않습니다.

- `npm test`로 화면, 세션, 모의 소셜 로그인과 테마 전환을 확인합니다.
- `node --test deploy/study-access.test.mjs`로 서버의 접근 판단 로직을 검사합니다.
- `PUBLIC_URL=. npm run build`로 하위 경로용 빌드를 만듭니다.

## 로그인과 저장

인증 전에는 로그인 폼만 표시합니다. 기존 세션은 /api/token/verify로 검증하며, 만료 전에 /api/token/refresh로 갱신합니다. 로그인과 로그아웃은 같은 도메인에서 기존 React 프로젝트의 쿠키를 공유합니다.

개발 서버는 /api 요청을 기본적으로 https://jungs-auth.dev/api 로 전달합니다. .env.local의 STUDY_API_TARGET으로 변경할 수 있습니다. 운영 환경도 /api/를 인증 서버로 프록시합니다. 아이디 로그인은 /api/user/login을 사용합니다.

카카오·네이버·구글 로그인은 https://jungs-auth.dev/jungs-study/ 에서 시작하고 완료합니다. 다른 호스트에서 누르면 해당 도메인으로 먼저 이동합니다. /api/oauth/{provider}로 인증을 시작하고 결과를 받은 후 /api/oauth/check/idp/register로 기존 연결 여부만 확인합니다. 연결된 경우에만 /api/user/idp/login을 호출합니다. 신규 회원가입은 지원하지 않습니다.

메모는 로그인 토큰으로 /api/memo 및 /api/memo/{id}에서 관리합니다. 공부 파트 이름은 category로 전송합니다. 기존 브라우저 메모는 수정 후 저장하면 서버로 옮깁니다.

채용 공고는 로그인 토큰으로 /api/my-career 및 /api/my-career/{id}에서 관리합니다. 기존 브라우저 공고는 수정 후 저장하면 서버로 옮기고 연결된 이력서의 공고 번호도 변경합니다.

글, 메모와 원문의 연결 정보, 북마크, 학습 진도와 이력서는 브라우저 localStorage에 회원 번호별로 저장합니다. 기존 게스트 기록은 표시하지 않습니다. 사이트 데이터를 삭제하면 기록도 지워지며 도메인이 바뀌면 자동 이전되지 않습니다. 공유 기기에서는 민감한 내용을 저장하지 마세요.

상단의 해와 달 버튼으로 화면 테마를 변경합니다. 처음에는 기기 설정을 따르며 이후 선택은 브라우저에 저장됩니다. src/Study.js에서 공부 화면을, src/library.js에서 탭과 파트를 관리합니다. src/interview.json과 src/guide.json은 로그인 후 불러오는 학습 자료입니다. 기존 interview.html 주소도 로그인 확인을 거칩니다.

## 서버 접근 제한과 소셜 로그인 설정

인증이 필요한 학습 자료는 별도 JavaScript 파일로 빌드됩니다. 배포 스크립트는 파일 접근 권한을 검사하지 않습니다. 로그인 화면과 별개로 학습 파일의 직접 다운로드를 제한하려면 아래 Nginx 설정을 적용하세요. 소셜 로그인 복귀 경로만 설정할 경우 deploy/study-oauth.conf와 deploy/study.conf의 /idp/result 블록을 참고하세요.

1. Nginx의 HTTP JavaScript 모듈(njs)을 활성화하고 deploy/study-access.mjs를 /etc/nginx/study-access.mjs로 복사합니다.
2. deploy/study.conf의 인증 서버 주소(기본 127.0.0.1:8080)를 확인합니다. 해당 파일을 jungs-auth.dev HTTPS server 블록의 일반 JS 정규식보다 앞에서 include 합니다. 기존 /idp/result 설정이 있으면 중복되지 않게 병합합니다. 웹 루트는 /var/www/html입니다. 동일한 파일을 제공하는 HTTP 및 IP 접속은 HTTPS 정식 주소로 리디렉션하세요.
3. `deploy/study-oauth.conf`를 `/etc/nginx/study-oauth.conf`로 복사하고, `/api/oauth/callback/`을 처리하는 기존 location의 `proxy_pass` 바로 뒤에 `include /etc/nginx/study-oauth.conf;`를 추가합니다. 기존 `proxy_redirect` 설정이 있으면 새 규칙을 앞에 두고 기존 규칙을 유지하며 중복된 `default`는 제거합니다. 기존 설정이 `off`이거나 `proxy_pass`에 변수를 쓰면 새 파일의 `proxy_redirect default;`를 빼고 `off`도 제거합니다. 공부 앱에서 시작한 카카오·네이버·구글 로그인은 studyOAuth 쿠키를 기준으로 Spring 응답의 `/idp/result` 주소에 `&redirect=/jungs-study`를 추가합니다. 브라우저가 이 주소를 요청하면 `study.conf`에서 `/jungs-study/`로 돌려보냅니다. 다른 요청에는 기존 React 앱의 index.html을 사용합니다. 인증 서버에서 제공업체별 OAuth state 검증을 유지하세요.
4. `sudo nginx -t && sudo systemctl reload nginx`로 적용합니다. 비로그인 상태에서 /jungs-study/static/js/0.test.chunk.js 요청에 401 또는 403이 나오는지 확인합니다.

## 배포

`npm run deploy`는 기존 react-project와 같은 SSH 계정과 키로 [deploy/path.txt](deploy/path.txt)의 /var/www/html/jungs-study에 배포합니다. 빌드 직후 SCP와 SSH로 빌드를 교체한 뒤 https://jungs-auth.dev/jungs-study/ 의 응답을 빌드와 비교합니다. 배포 계정은 스크립트의 sudo 명령을 비대화식으로 실행할 수 있어야 합니다.

기존 react-project는 배포 과정에서 /var/www/html/*를 삭제하므로 두 앱을 함께 배포할 때는 react-project를 먼저 배포하세요.
