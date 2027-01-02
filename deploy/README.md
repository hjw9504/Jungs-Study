답# 운영 배포 가이드

[프로젝트 README로 돌아가기](../README.md)

기본 학습 자료는 공개 앱에 포함됩니다. 관리자 화면은 별도 JavaScript 파일로 불러옵니다. 아래 설정으로 해당 파일을 요청하는 세션을 확인하고, 서버 API에서는 각 요청의 관리자 권한을 검사하세요.

## 1. 관리자 화면 파일 접근 제어

1. Nginx의 HTTP JavaScript 모듈(njs)을 활성화하고 [study-access.mjs](study-access.mjs)를 `/etc/nginx/study-access.mjs`로 복사합니다.
2. [study.conf](study.conf)의 인증 서버 주소(기본 `127.0.0.1:8080`)와 웹 루트(`/var/www/html`)를 확인합니다. 운영 환경의 `/api/` 요청도 인증 서버로 프록시합니다.
3. `jungs-auth.dev`의 HTTPS `server` 블록에서 일반 JS 정규식보다 앞에 `study.conf`를 포함합니다. 기존 `/idp/result` 블록이 있으면 중복되지 않게 병합합니다.
4. 같은 파일을 제공하는 HTTP 및 IP 접속은 HTTPS 정식 주소로 리디렉션합니다.

### 탭 주소 직접 접속

코드 노트 배포 시 `/monaco-notices.txt`, `/code-licenses.txt`와 빌드가 생성한 `*.LICENSE.txt`를 함께 게시하세요. 두 고지 파일은 로그인 없이 읽을 수 있어야 합니다. 편집기와 실행기의 JavaScript 청크에는 기존 회원 인증을 적용합니다.

[study.conf](study.conf)는 `/login`과 등록된 탭 경로를 앱으로 연결합니다. 회원용 코드 노트(`/code`, `/code/unique` 등), 내 학습 탭과 공개 상세 페이지를 직접 열 수 있도록 `/learning`, `/account`, `/cs/14`, `/glossary/jvm/136` 등의 경로에 대한 규칙도 적용하세요. 파트 주소도 앱으로 연결합니다. `/spring`과 `/glossary/jvm`을 새로고침하면 해당 파트가 열리고, 비로그인 상태에서 `/memo/part/auth`를 열면 로그인 화면으로 이동합니다. 숫자 ID의 존재 여부는 프론트엔드가 판단하므로 없는 번호도 서버에서는 HTTP 200을 반환할 수 있습니다. 기존 `location /`의 `try_files ... /index.html` 폴백을 이 파일의 `location /`으로 교체하고 기존 `@study_unknown` 리다이렉트를 제거하세요. 같은 블록을 두 번 정의하지 마세요. 앱의 웹 루트와 기존 API, 정적 파일, OAuth 경로 설정은 유지합니다.

`/mypage`와 `/profile/unknown`은 로그인 상태에 관계없이 서버에서 HTTP 404를 반환합니다. 앱은 세션 확인 후 비로그인 방문자를 `/login`으로 이동시키고 로그인 회원에게는 원래 주소에서 404 페이지를 표시합니다. Nginx는 `error_page 404 /index.html`로 앱을 내부 호출합니다. 중첩 경로에서도 정적 파일을 불러올 수 있도록 `PUBLIC_URL=/`로 빌드하세요. `/profile/`은 `/profile`로 이동합니다. 설정 적용 후 `curl -I https://jungs-auth.dev/mypage`로 404 응답과 리다이렉트가 없음을 확인하세요.

## 2. 소셜 로그인 복귀 경로

복귀 경로만 설정할 때는 [study-oauth.conf](study-oauth.conf)와 [study.conf](study.conf)의 `/idp/result` 블록을 함께 적용합니다.

1. `study-oauth.conf`를 `/etc/nginx/study-oauth.conf`로 복사합니다.
2. `/api/oauth/callback/`을 처리하는 기존 `location`의 `proxy_pass` 바로 뒤에 `include /etc/nginx/study-oauth.conf;`를 추가합니다.
3. 새 규칙을 기존 `proxy_redirect` 규칙 앞에 두고 중복된 `default`를 제거합니다. 기존 설정이 `off`이거나 `proxy_pass`에 변수를 쓰면 새 파일의 `proxy_redirect default;`와 기존 `off` 설정을 모두 제거합니다.

앱은 `/api/oauth/{provider}`로 인증을 시작합니다. Nginx는 `studyOAuth` 쿠키 값이 `kakao`, `github`, `google` 중 하나이면 Spring 응답의 `/idp/result` 주소에 `&redirect=/`를 추가합니다. 브라우저가 이 주소를 요청하면 공부 앱은 `/`로 돌아와 로그인 시작 시의 탭 경로를 복원합니다. 쿠키가 없거나 목록에 없는 값이면 기존 React 앱의 `index.html`로 연결됩니다. 제공업체를 추가할 때는 두 설정 파일의 허용 목록을 함께 업데이트하세요.

인증 서버에서 제공업체별 OAuth `state` 검증을 유지하세요. 앱은 `/api/oauth/check/idp/register`로 연결 여부를 확인한 뒤 기존 계정은 `/api/user/idp/login`으로 로그인합니다. 미가입 계정은 약관 동의 후 사용자가 가입을 제출하면 `/api/user/idp/register`를 호출하고 성공 시 로그인합니다.

## 3. 설정 적용과 확인

앱 배포 스크립트는 정적 파일만 교체합니다. 소셜 로그인 복귀 규칙을 바꿨다면 운영 서버에서 실제로 사용하는 Nginx 설정에도 변경을 반영하세요.

서버에서 설정을 검사하고 다시 불러옵니다.

```bash
sudo nginx -t && sudo systemctl reload nginx
curl -I https://jungs-auth.dev/learning
curl -i https://jungs-auth.dev/static/js/0.test.chunk.js
curl -sSI --cookie 'studyOAuth=github' 'https://jungs-auth.dev/idp/result?idp_type=github'
```

마지막 요청은 서버의 첫 번째 리다이렉트만 확인합니다. 위 설정 예시를 적용하면 `Location`은 `https://jungs-auth.dev/#idp_type=github`입니다. GitHub와 구글 모두 공부 앱으로 직접 복귀해야 합니다. `/sns/idp/result`로 이동하면 운영 서버에서 구글 요청을 처리하는 규칙에 `github`도 포함되어 있는지 확인하세요.

쿠키 없이 `/learning`에 요청하면 앱 진입 파일이 반환되고 브라우저에서는 로그인 화면이 열립니다. 별도 JS 파일 요청에는 **401 또는 403**이 반환되는지 확인하세요.

## 4. 앱 배포

**두 앱을 함께 배포할 때는 `react-project`를 먼저 배포하세요.** 해당 프로젝트의 배포 과정에서 `/var/www/html/*`를 삭제합니다.

[deploy.sh](deploy.sh)의 SSH 계정과 키는 기존 `react-project`와 같습니다. 배포 계정은 스크립트의 `sudo` 명령을 비대화식으로 실행할 수 있어야 합니다.

프로젝트 루트에서 `npm run deploy`를 실행합니다. 빌드 후 SCP와 SSH로 [path.txt](path.txt)에 지정한 `/var/www/html/jungs-study`의 파일을 교체하고 [운영 사이트](https://jungs-auth.dev/jungs-study/)의 응답을 빌드와 비교합니다.
