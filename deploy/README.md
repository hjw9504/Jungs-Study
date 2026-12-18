# 운영 배포 가이드

[프로젝트 README로 돌아가기](../README.md)

로그인 후 불러오는 학습 자료는 별도 JavaScript 파일로 빌드됩니다. 배포 스크립트는 이 파일의 접근 권한을 검사하지 않습니다. 직접 다운로드를 제한하려면 Nginx 설정과 비로그인 접근 테스트를 모두 진행하세요.

## 1. 학습 자료 접근 제어

1. Nginx의 HTTP JavaScript 모듈(njs)을 활성화하고 [study-access.mjs](study-access.mjs)를 `/etc/nginx/study-access.mjs`로 복사합니다.
2. [study.conf](study.conf)의 인증 서버 주소(기본 `127.0.0.1:8080`)와 웹 루트(`/var/www/html`)를 확인합니다. 운영 환경의 `/api/` 요청도 인증 서버로 프록시합니다.
3. `jungs-auth.dev`의 HTTPS `server` 블록에서 일반 JS 정규식보다 앞에 `study.conf`를 포함합니다. 기존 `/idp/result` 블록이 있으면 중복되지 않게 병합합니다.
4. 같은 파일을 제공하는 HTTP 및 IP 접속은 HTTPS 정식 주소로 리디렉션합니다.

## 2. 소셜 로그인 복귀 경로

복귀 경로만 설정할 때는 [study-oauth.conf](study-oauth.conf)와 [study.conf](study.conf)의 `/idp/result` 블록을 함께 적용합니다.

1. `study-oauth.conf`를 `/etc/nginx/study-oauth.conf`로 복사합니다.
2. `/api/oauth/callback/`을 처리하는 기존 `location`의 `proxy_pass` 바로 뒤에 `include /etc/nginx/study-oauth.conf;`를 추가합니다.
3. 새 규칙을 기존 `proxy_redirect` 규칙 앞에 두고 중복된 `default`를 제거합니다. 기존 설정이 `off`이거나 `proxy_pass`에 변수를 쓰면 새 파일의 `proxy_redirect default;`와 기존 `off` 설정을 모두 제거합니다.

앱은 `/api/oauth/{provider}`로 인증을 시작합니다. Nginx는 `studyOAuth` 쿠키를 확인해 Spring 응답의 `/idp/result` 주소에 `&redirect=/jungs-study`를 추가합니다. 브라우저가 이 주소를 요청하면 공부 앱은 `/jungs-study/`로 돌아가고 다른 요청은 기존 React 앱의 `index.html`로 연결됩니다.

인증 서버에서 제공업체별 OAuth `state` 검증을 유지하세요. 앱은 `/api/oauth/check/idp/register`로 연결 여부를 확인한 뒤 연결된 계정에만 `/api/user/idp/login`을 호출합니다.

## 3. 설정 적용과 확인

서버에서 설정을 검사하고 다시 불러옵니다.

```bash
sudo nginx -t && sudo systemctl reload nginx
curl -i https://jungs-auth.dev/jungs-study/static/js/0.test.chunk.js
```

쿠키 없는 요청에 **401 또는 403**이 반환되는지 확인하세요.

## 4. 앱 배포

**두 앱을 함께 배포할 때는 `react-project`를 먼저 배포하세요.** 해당 프로젝트의 배포 과정에서 `/var/www/html/*`를 삭제합니다.

[deploy.sh](deploy.sh)의 SSH 계정과 키는 기존 `react-project`와 같습니다. 배포 계정은 스크립트의 `sudo` 명령을 비대화식으로 실행할 수 있어야 합니다.

프로젝트 루트에서 `npm run deploy`를 실행합니다. 빌드 후 SCP와 SSH로 [path.txt](path.txt)에 지정한 `/var/www/html/jungs-study`의 파일을 교체하고 [운영 사이트](https://jungs-auth.dev/jungs-study/)의 응답을 빌드와 비교합니다.
