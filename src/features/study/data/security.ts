// Examples are displayed as text. No sample sends requests from the study app.
import type {Lab} from "../types";
const rfc = (n: number) => ["RFC " + n, "https://www.rfc-editor.org/rfc/rfc" + n + ".html"];
const owasp = (name: string, path: string) => [name, "https://cheatsheetseries.owasp.org/cheatsheets/" + path + "_Cheat_Sheet.html"];
const oidc = ["OpenID Connect Core", "https://openid.net/specs/openid-connect-core-1_0.html"];
const webauthn = ["W3C WebAuthn", "https://www.w3.org/TR/webauthn-3/"];
const simple = ["SimpleWebAuthn 서버 가이드", "https://simplewebauthn.dev/docs/packages/server"];
const storage = owasp("OWASP 암호화 저장", "Cryptographic_Storage");
const keys = owasp("OWASP 키 관리", "Key_Management");

export const labs: Record<string, Lab[]> = {
  "2.6": [{
    name: "TLS 1.3에서 서버 신원 확인하기",
    labels: ["ClientHello", "서버 인증", "신뢰 검증", "Finished"],
    flow: [
      ["클라이언트", "서버", "ClientHello로 지원 버전과 키 공유 값을 보낸다."],
      ["서버", "클라이언트", "ServerHello 후 암호화된 확장 정보와 인증서, CertificateVerify, Finished를 보낸다."],
      ["클라이언트", "클라이언트", "신뢰 체인과 호스트명, 서명, 핸드셰이크 무결성을 검증한다."],
      ["클라이언트", "서버", "Finished 후 애플리케이션 데이터를 전송한다. mTLS에서는 요청받은 클라이언트 인증도 수행한다."],
    ],
    lang: "Java 21 · JDK 기본 검증을 유지하는 요청 구성",
    code: `var client = java.net.http.HttpClient.newBuilder()
    .connectTimeout(java.time.Duration.ofSeconds(2)).build();
var req = java.net.http.HttpRequest.newBuilder(
    java.net.URI.create("https://api.example.com/health"))
    .timeout(java.time.Duration.ofSeconds(4)).GET().build();`,
    check: "재개 없는 일반 핸드셰이크 예다. 테스트 인증서의 호스트명이 다르면 연결을 중단해야 한다. 검증을 생략하는 TrustManager를 설치하지 않는다.",
    refs: [rfc(8446), rfc(9525)],
  }],
  "10.4": [{
    name: "세션 로그인과 로그아웃",
    labels: ["로그인", "세션 교체", "Set-Cookie", "세션 조회", "로그아웃"],
    flow: [
      ["브라우저", "인증 서버", "HTTPS로 로그인 정보와 CSRF 토큰을 제출한다."],
      ["인증 서버", "세션 저장소", "비밀번호 검증 후 기존 세션 ID를 교체하고 회원 ID와 만료 시각을 저장한다."],
      ["인증 서버", "브라우저", "Set-Cookie로 임의의 세션 ID만 보낸다."],
      ["브라우저", "API", "쿠키를 동반한 요청마다 세션 만료와 리소스 권한을 확인한다."],
      ["인증 서버", "세션 저장소", "로그아웃 시 서버 세션을 무효화하고 같은 경로의 쿠키를 만료시킨다."],
    ],
    lang: "Spring · 서버 세션 ID를 쿠키로 반환하는 예시",
    code: `var cookie = ResponseCookie.from("__Host-sid", sessionId)
    .secure(true).httpOnly(true).path("/")
    .sameSite("Lax").build();
response.addHeader("Set-Cookie", cookie.toString());`,
    check: "__Host- 쿠키에는 Domain을 지정하지 않는다. 로그아웃 직전 ID를 다시 제출해도 이전 세션이 복원되지 않는지 확인한다.",
    refs: [owasp("OWASP 세션 관리", "Session_Management")],
  }],
  "10.5": [{
    name: "OAuth 2.0 인가 코드와 PKCE, OIDC 로그인",
    labels: ["로그인 시작", "인가 URL", "인증·동의", "리디렉션", "code + state", "코드 교환", "토큰 응답", "세션 발급"],
    flow: [
      ["브라우저", "서비스 서버", "로그인 시작. 서버는 거래별 state, nonce, verifier를 만들고 브라우저 세션과 제공자에 묶어 짧게 저장한다."],
      ["서비스 서버", "브라우저", "등록된 인가 주소로 이동시킨다. response_type=code, scope=openid, state, nonce, code_challenge, S256을 포함한다."],
      ["브라우저", "인가 서버", "사용자가 인증하고 요청 권한을 승인한다."],
      ["인가 서버", "브라우저", "인가 서버가 등록된 redirect_uri로 code와 state를 돌려보낸다."],
      ["브라우저", "서비스 서버", "콜백의 state와 예상 발급자를 확인하고 거래를 한 번만 소비한다. 오류 응답이면 중단한다."],
      ["서비스 서버", "토큰 엔드포인트", "code, 동일한 redirect_uri, code_verifier와 해당 클라이언트의 인증 정보를 HTTPS로 제출한다."],
      ["토큰 엔드포인트", "서비스 서버", "코드와 PKCE를 검증한 뒤 토큰을 발급한다. 서비스는 OIDC 라이브러리로 ID 토큰 서명·iss·aud·exp·nonce 등을 검증한다."],
      ["서비스 서버", "브라우저", "검증된 (iss, sub)로 계정을 조회하고 새 세션을 발급한다. API 호출에는 대상 API용 액세스 토큰을 사용한다."],
    ],
    request: `GET /authorize?response_type=code
    &client_id=study-web
    &redirect_uri=https%3A%2F%2Fstudy.example.com%2Fcallback
    &scope=openid%20profile
    &state={state}&nonce={nonce}
    &code_challenge={challenge}&code_challenge_method=S256

POST /token
Content-Type: application/x-www-form-urlencoded
Authorization: Basic {서버에서만 구성한 클라이언트 인증 값}

grant_type=authorization_code&code={code}
&redirect_uri=https%3A%2F%2Fstudy.example.com%2Fcallback
&code_verifier={verifier}`,
    lang: "Java 21 · PKCE S256 생성 부분",
    code: `var rng = new java.security.SecureRandom();
var random = new byte[32];
rng.nextBytes(random);
var b64 = java.util.Base64.getUrlEncoder().withoutPadding();
String verifier = b64.encodeToString(random);
String challenge = b64.encodeToString(
    java.security.MessageDigest.getInstance("SHA-256")
        .digest(verifier.getBytes(java.nio.charset.StandardCharsets.US_ASCII)));`,
    check: "verifier는 이 예에서 43자이며 인가 URL에 넣지 않는다. state는 브라우저 거래, nonce는 ID 토큰, PKCE는 코드 교환을 각각 연결한다. 다른 거래의 verifier나 재사용한 state로는 성공하면 안 된다. OAuth만 쓰는 위임 인가에는 ID 토큰을 기대하지 않는다.",
    refs: [rfc(6749), rfc(7636), rfc(9700), oidc],
  }],
  "10.1": [{
    name: "서명된 JWT 액세스 토큰 검증",
    labels: ["Access Token", "키 선택", "토큰 검증", "권한별 조회"],
    flow: [
      ["클라이언트", "메모 API", "Authorization 헤더에 메모 API용 액세스 토큰을 전달한다."],
      ["메모 API", "키 캐시", "사전에 고정한 발급자의 공개키 중 kid에 맞는 키를 선택한다."],
      ["메모 API", "검증기", "허용 알고리즘과 토큰 유형, 서명, 발급자, 대상, 유효 시간을 검사한다."],
      ["메모 API", "저장소", "필요한 scope와 소유권이 모두 확인된 리소스만 반환한다."],
    ],
    lang: "JavaScript · jose, RFC 9068 형식의 토큰만 받는 예시",
    code: `import { createRemoteJWKSet, jwtVerify } from "jose";
const issuer = "https://id.example.com";
const jwks = createRemoteJWKSet(new URL("https://id.example.com/keys"));
async function readToken(token) {
  const { payload } = await jwtVerify(token, jwks, {
    algorithms: ["RS256"], issuer, audience: "memo-api",
    typ: "at+jwt", requiredClaims: ["exp", "iat", "sub", "client_id", "jti"]
  });
  if (!String(payload.scope ?? "").split(" ").includes("memo:read"))
    throw new Error("insufficient_scope");
  return payload.sub;
}`,
    check: "발급자와 키 URL은 예시 설정 값이다. 같은 키로 서명한 다른 API 토큰과 ID 토큰도 거부한다. 서명 검증 실패는 인증 실패, 권한 부족은 인가 실패로 구분한다.",
    refs: [rfc(8725), rfc(9068)],
  }],
  "10.2": [{
    name: "외부 계정 연결 시 기존 회원 보호하기",
    labels: ["연결 요청", "인증 시작", "식별자 확인", "연결 저장"],
    flow: [
      ["회원", "서비스", "최근 재인증한 세션으로 연결을 요청한다."],
      ["서비스", "외부 IdP", "연결 목적·현재 회원·제공자를 한 거래에 묶어 인증을 시작한다."],
      ["서비스", "검증기", "콜백과 ID 토큰을 검증하고 발급자와 주체를 추출한다."],
      ["서비스", "DB", "기존 연결을 덮어쓰지 않고 한 계정에만 연결한다."],
    ],
    lang: "SQL · 검증 후 저장하는 OIDC 연결 테이블",
    code: `CREATE TABLE identity_link (
  issuer VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  member_id BIGINT NOT NULL,
  PRIMARY KEY (issuer, subject)
); -- 식별자는 대소문자를 구별하는 비교 규칙 사용`,
    check: "이메일이 같아도 자동 병합하지 않는다. 다른 회원에게 연결된 식별자의 충돌은 중단하고 기존 소유자를 바꾸지 않는다. 앱의 기존 로그인 화면은 신규 연결을 만들지 않는다.",
    refs: [oidc, rfc(9700)],
  }],
  "10.3": [{
    name: "서명된 구독 알림과 중복 처리",
    labels: ["JWS 전송", "서명 검증", "중복 제거", "상태 반영"],
    flow: [
      ["앱 스토어", "웹훅 서버", "signedPayload를 보낸다."],
      ["웹훅 서버", "공식 검증기", "신뢰 루트·인증서 체인·서명과 앱 식별자 및 환경을 검증한다."],
      ["웹훅 서버", "수신함", "검증한 알림 UUID를 고유 키로 영속화한다."],
      ["작업자", "구독 원장", "내부 거래 정보도 검증하고 최신 상태와 비교한 뒤 구독을 갱신한다."],
    ],
    lang: "Java · Apple 서버 라이브러리 호출과 수신함 저장 예시",
    code: `// verifier는 앱과 환경별로 구성한 SignedDataVerifier
var notice = verifier.verifyAndDecodeNotification(signedPayload);
inbox.insertIfAbsent(notice.getNotificationUUID(), signedPayload);
// 수신함 커밋 후 성공 응답. 내부 거래 JWS도 별도 검증한다.`,
    check: "수신함은 예시 저장소다. 같은 알림 두 건은 한 건만 처리하고 영속화 실패에는 성공 응답을 보내지 않는다.",
    refs: [["Apple App Store Server Library", "https://github.com/apple/app-store-server-library-java"]],
  }],
};

labs["10.6"] = [
  {
    name: "패스키 등록 · 확인된 계정에 공개키 연결",
    labels: ["등록 옵션", "키 생성 요청", "등록 응답", "검증 요청", "공개키 저장"],
    flow: [
      ["서비스 서버", "브라우저", "최근 재인증을 확인하고 임의의 challenge와 불투명한 user.id, RP ID, 허용 알고리즘을 제공한다. 서버에 등록 목적과 계정, 만료 시각을 보관한다."],
      ["브라우저", "인증기", "navigator.credentials.create를 요청한다. 사용자는 기기 잠금이나 생체 인증으로 확인한다."],
      ["인증기", "브라우저", "RP에 묶인 키 쌍을 만들고 credential ID와 공개키를 포함한 등록 응답을 반환한다. 생체 정보는 서버로 보내지 않는다."],
      ["브라우저", "서비스 서버", "등록 응답을 전송한다. 서버는 일회성 거래와 origin·RP ID·challenge·사용자 검증 여부, 등록 정책을 확인한다."],
      ["서비스 서버", "DB", "검증된 credential ID·공개키·카운터를 해당 회원에 연결한다. 이미 등록된 ID를 다른 회원에게 재할당하지 않는다."],
    ],
    browser: `// startRegistration은 @simplewebauthn/browser에서 가져온다.
const body = await startRegistration({ optionsJSON });
// body를 등록 검증 API로 보낸다. 취소 시 등록을 중단한다.`,
    lang: "TypeScript · SimpleWebAuthn 서버 검증 부분",
    code: `// tx는 현재 세션의 만료 전 등록 거래를 원자적으로 꺼낸 결과
const result = await verifyRegistrationResponse({
  response: body,
  expectedChallenge: tx.challenge,
  expectedOrigin: "https://study.example.com",
  expectedRPID: "study.example.com",
  requireUserVerification: true,
});
if (!result.verified || !result.registrationInfo) throw Error("등록 거부");
const { id, publicKey, counter } = result.registrationInfo.credential;
await credentials.insertUnique(tx.memberId, { id, publicKey, counter });`,
    check: "예제는 사용자 검증을 필수로 요청하고 서버도 같은 정책을 적용한다. 등록 중 계정이 바뀌었거나 거래가 이미 사용됐다면 거부한다. 인증기 분실에 대비해 추가 패스키와 복구 절차를 준비한다.",
    refs: [webauthn, simple],
  },
  {
    name: "패스키 로그인 · 새 챌린지의 서명 검증",
    labels: ["인증 옵션", "서명 요청", "서명 응답", "인증 응답", "검증·갱신"],
    flow: [
      ["서비스 서버", "브라우저", "로그인용 새 challenge와 RP ID를 보낸다. 이 예는 계정을 먼저 선택하고 그 회원의 credential 목록으로 제한한다."],
      ["브라우저", "인증기", "navigator.credentials.get으로 사용자 확인과 서명을 요청한다."],
      ["인증기", "브라우저", "authenticatorData와 SHA-256(clientDataJSON)을 이어 붙인 값에 서명한다."],
      ["브라우저", "서비스 서버", "credential ID, clientDataJSON, authenticatorData, signature를 보낸다."],
      ["서비스 서버", "DB", "거래·소유자·응답 유형·origin·RP ID 해시·UP·UV·서명을 검증하고 성공 시 카운터와 세션을 갱신한다."],
    ],
    lang: "TypeScript · SimpleWebAuthn 서버 검증 부분",
    browser: `// 서버의 새 로그인 옵션을 @simplewebauthn/browser에 전달한다.
const body = await startAuthentication({ optionsJSON });
// body를 로그인 검증 API로 보낸다.`,
    code: `const credential = await credentials.findOwned(tx.memberId, body.id);
if (!credential) throw Error("인증 거부");
const result = await verifyAuthenticationResponse({
  response: body, credential,
  expectedChallenge: tx.challenge,
  expectedOrigin: "https://study.example.com",
  expectedRPID: "study.example.com",
  requireUserVerification: true,
});
if (!result.verified) throw Error("인증 거부");
await credentials.saveCounter(credential.id, result.authenticationInfo.newCounter);
await sessions.rotate(tx.memberId);`,
    check: "tx는 세션과 로그인 목적에 묶인 만료 전 거래를 한 번만 꺼낸 값이다. 검증 예외가 나면 세션을 발급하지 않는다. UP는 사용자 존재, UV는 사용자 검증이다. 동기화된 패스키에서 카운터가 계속 0일 수 있어 카운터만으로 복제를 단정하지 않는다.",
    refs: [webauthn, simple],
  },
];

labs["10.8"] = [
  {
    name: "TV의 QR 로그인 · OAuth 2.0 Device Authorization Grant",
    labels: ["기기 인가 요청", "코드 발급", "QR 표시", "승인·거절", "폴링", "토큰 발급"],
    flow: [
      ["TV", "인가 서버", "TV가 자신의 client_id와 요청 범위를 보내 기기 인가를 시작한다."],
      ["인가 서버", "TV", "device_code, user_code, verification_uri, expires_in과 선택적 interval을 받는다."],
      ["TV", "사용자", "user_code와 확인 주소를 표시한다. verification_uri_complete가 제공되면 이 주소를 QR에 담는다. device_code는 TV가 보관한다."],
      ["휴대폰", "인가 서버", "QR을 열고 공식 도메인과 TV에 표시된 코드를 대조한 뒤 계정과 권한을 확인해 승인하거나 거절한다."],
      ["TV", "토큰 엔드포인트", "지정된 간격을 지켜 device_code로 토큰을 요청한다. 대기 중이면 기다리고 slow_down이면 이후 간격도 늘린다."],
      ["토큰 엔드포인트", "TV", "승인된 기기에 토큰을 반환한다. 거절·만료 시 이번 거래를 종료한다."],
    ],
    request: `POST /device_authorization
Content-Type: application/x-www-form-urlencoded

client_id=study-tv&scope=library.read

POST /token
Content-Type: application/x-www-form-urlencoded

grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code
&device_code={device_code}&client_id=study-tv`,
    lang: "JavaScript · RFC 8628 폴링 간격 계산",
    code: `function nextDelay(error, seconds = 5) {
  if (error === "authorization_pending") return seconds;
  if (error === "slow_down") return seconds + 5;
  return null; // 거절, 만료 등은 폴링 중단
}
let interval = nextDelay("slow_down", 5);          // 10
interval = nextDelay("authorization_pending", interval); // 10`,
    check: "최초 요청 전에도 interval만큼 기다리고, 생략됐으면 5초를 적용한다. 만료 시각을 따로 검사한다. 통신 타임아웃에는 요청 빈도를 낮춘다. 다른 사람이 보낸 QR을 대신 승인하지 않도록 기기명과 코드를 보여 준다.",
    refs: [rfc(8628)],
  },
  {
    name: "PC 브라우저와 모바일 앱 · 자체 일회성 승인 설계",
    labels: ["요청 생성", "QR 스캔", "기기 승인", "승인 소비", "세션 발급"],
    flow: [
      ["PC", "서비스", "서버가 예측 불가능한 공개 요청 ID와 브라우저 전용 비밀을 분리한다. DB에는 비밀의 해시와 짧은 만료 시간을 저장한다."],
      ["PC", "모바일 앱", "QR에는 공식 승인 주소와 공개 요청 ID만 담는다. 계정 토큰이나 브라우저 비밀을 포함하지 않는다."],
      ["모바일 앱", "서비스", "인증된 계정으로 기기 정보와 양쪽 비교 코드를 확인한 뒤 명시적으로 승인한다. PENDING 상태와 만료를 검사해 APPROVED로 바꾼다."],
      ["PC", "서비스", "최초 브라우저 전용 쿠키와 CSRF 보호를 사용해 승인 결과 소비를 요청한다."],
      ["서비스", "PC", "조건부 갱신에 성공한 한 요청에만 새 로그인 세션을 발급한다."],
    ],
    lang: "PostgreSQL · 최초 브라우저에 한 번만 승인 결과 전달",
    code: `UPDATE login_request
SET state = 'CONSUMED', consumed_at = clock_timestamp()
WHERE request_id = :id AND state = 'APPROVED'
  AND browser_secret_hash = :server_computed_hash
  AND expires_at > clock_timestamp()
RETURNING approved_member_id;`,
    check: "이 흐름은 자체 서비스 예시이며 RFC 8628과 다르다. QR 스캔만으로 승인하지 않는다. 반환된 행이 없으면 로그인시키지 않는다. 세션 생성과 소비의 원자성을 확보하거나 실패 시 새 거래를 요구한다. 비교 코드만으로 실시간 중계 위험이 완전히 사라지지는 않는다.",
    refs: [rfc(8628), owasp("OWASP 거래 승인", "Transaction_Authorization")],
  },
];

labs["10.7"] = [{
  name: "리프레시 토큰 한 번만 교환하기",
  labels: ["교환 요청", "일회성 소비", "후속 토큰 기록", "토큰 교체"],
  flow: [
    ["클라이언트", "인가 서버", "세션별로 갱신 요청을 하나로 모아 기존 리프레시 토큰을 보낸다."],
    ["인가 서버", "저장소", "클라이언트 바인딩·만료·철회 상태를 확인하고 이전 토큰을 한 번만 소비한다."],
    ["인가 서버", "저장소", "같은 계열에 후속 토큰의 해시를 기록하고 커밋한다."],
    ["인가 서버", "클라이언트", "새 토큰 쌍을 반환한다. 이미 소비한 토큰이 재등장하면 계열을 확인하고 활성 후속 토큰을 철회한다."],
  ],
  lang: "SQL · 트랜잭션 안에서 갱신권을 획득하는 부분",
  code: `UPDATE refresh_token SET used_at = CURRENT_TIMESTAMP
WHERE token_hash = :hash AND client_id = :client
  AND used_at IS NULL AND revoked_at IS NULL
  AND expires_at > CURRENT_TIMESTAMP;`,
  check: "갱신이 한 행일 때만 다음 토큰을 만든다. 0행이면 미등록·만료·재사용을 구분한다. 계열 잠금으로 철회와 후속 발급의 경쟁도 막는다. 응답 유실 후 재시도까지 포함해 정책을 검증한다.",
  refs: [rfc(9700)],
}];

labs["10.9"] = [{
  name: "AES-GCM으로 메모를 암호화하고 검증하기",
  labels: ["키 발급", "암호화", "암호문 저장", "복호화·검증"],
  flow: [
    ["서비스", "키 관리 계층", "암호화할 레코드에 사용할 새 데이터 키와 키 버전을 얻는다."],
    ["서비스", "암호 모듈", "평문, 데이터 키, 96비트 nonce, 신뢰한 레코드 식별자 AAD를 전달한다."],
    ["암호 모듈", "저장소", "암호문과 인증 태그, nonce, 키 버전과 래핑된 키를 저장한다."],
    ["서비스", "암호 모듈", "권한 확인 후 같은 AAD와 키로 복호화한다. 태그 검증에 실패하면 평문을 사용하지 않는다."],
  ],
  lang: "Java 21 · 단일 레코드 왕복 예제",
  code: `var gen = javax.crypto.KeyGenerator.getInstance("AES");
gen.init(256);
var key = gen.generateKey(); // 이 실습에서 딱 한 번 암호화
byte[] iv = new byte[12];
new java.security.SecureRandom().nextBytes(iv);
var params = new javax.crypto.spec.GCMParameterSpec(128, iv);
var utf8 = java.nio.charset.StandardCharsets.UTF_8;
byte[] aad = "memo:v1:42".getBytes(utf8);
var cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, key, params);
cipher.updateAAD(aad);
byte[] sealed = cipher.doFinal("학습 메모".getBytes(utf8));

cipher.init(javax.crypto.Cipher.DECRYPT_MODE, key, params);
cipher.updateAAD(aad);
String plain = new String(cipher.doFinal(sealed), utf8);`,
  check: "복호화 직전에 sealed[0] ^= 1; 을 넣으면 태그 검증에 실패해야 한다. 이 예제의 키는 메모리에만 있다. 운영에서는 키별 nonce 중복을 방지하고 재시작 후에도 키를 안전하게 복구할 수 있어야 한다.",
  refs: [storage, ["JDK 21 Cipher", "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/Cipher.html"]],
}];

labs["10.10"] = [{
  name: "가입 시 해시 저장과 로그인 검증",
  labels: ["가입", "해시 계산", "해시 저장", "로그인 확인"],
  flow: [
    ["브라우저", "서버", "TLS로 가입 요청을 전송한다. 비밀번호는 로그에 남기지 않는다."],
    ["서버", "Argon2id", "새 salt와 비용 설정으로 해시를 계산한다."],
    ["서버", "DB", "파라미터와 salt가 포함된 인코딩 문자열을 저장한다."],
    ["서버", "검증기", "로그인 때 저장한 문자열과 입력을 matches로 확인한다."],
  ],
  lang: "Spring Security · Bouncy Castle 의존성 필요",
  code: `var encoder = new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
// 가입 시
String stored = encoder.encode(password);
// 로그인 시 DB에서 읽은 stored를 사용
boolean valid = encoder.matches(submitted, stored);`,
  check: "같은 비밀번호를 두 번 인코딩하면 문자열은 달라도 두 값 모두 matches에 성공해야 한다. 틀린 값, 너무 긴 입력, 요청 폭주도 검증한다.",
  refs: [owasp("OWASP 비밀번호 저장", "Password_Storage"), ["Spring Argon2PasswordEncoder", "https://docs.spring.io/spring-security/site/docs/current/api/org/springframework/security/crypto/argon2/Argon2PasswordEncoder.html"]],
}];

labs["10.11"] = [{
  name: "공유 키 기반 웹훅의 무결성 확인",
  labels: ["웹훅 전송", "MAC 확인", "중복 제거", "결과 반영"],
  flow: [
    ["송신자", "수신 서버", "시각·이벤트 ID·원본 본문에 대한 HMAC을 함께 전송한다."],
    ["수신 서버", "검증기", "키와 헤더 형식을 확인하고 약속한 바이트열로 MAC을 다시 계산한다."],
    ["수신 서버", "수신함", "MAC과 시각 검증에 성공한 이벤트만 고유 ID로 저장한다."],
    ["작업자", "업무 DB", "순서와 상태 전이를 점검하고 한 번만 반영한다."],
  ],
  lang: "Java 21 · 예시 규약의 MAC 비교 부분",
  code: `// secretKey는 비밀 저장소에서 가져온 HmacSHA256 키
var mac = javax.crypto.Mac.getInstance("HmacSHA256");
mac.init(secretKey);
var prefix = timestamp + "." + eventId + ".";
mac.update(prefix.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
byte[] expected = mac.doFinal(rawBody);
boolean valid = java.security.MessageDigest.isEqual(expected, receivedMac);`,
  check: "예시 규약에서 시각은 정수 초, ID는 UUID로 형식을 제한한다. receivedMac은 디코딩된 바이트다. 본문 변경은 검증 실패, 같은 이벤트의 재전송은 중복 처리 방지가 기대 결과다. 실제 연동은 제공업체가 정의한 서명 규약을 따른다.",
  refs: [rfc(2104), rfc(9421)],
}];

labs["10.12"] = [{
  name: "데이터를 그대로 두고 상위 키 교체하기",
  labels: ["기존 키 조회", "재래핑", "버전 갱신", "복원 확인"],
  flow: [
    ["교체 작업자", "DB", "이전 버전으로 감싼 키와 레코드 버전을 읽는다."],
    ["교체 작업자", "KMS", "기존 컨텍스트를 확인하고 새 KEK로 재래핑한다."],
    ["교체 작업자", "DB", "버전이 같을 때만 래핑된 키와 키 ID를 함께 교체한다."],
    ["검증 작업자", "KMS", "표본 복호화와 복구 훈련 후 이전 키의 비활성화 여부를 결정한다."],
  ],
  lang: "의사 코드 · KMS가 재래핑을 지원하는 경우",
  code: `for row in oldKeyBatch:
    context = trustedContext(row.tenant, row.id)
    wrapped = kms.rewrap(row.wrappedKey, oldKey, newKey, context)
    changed = db.replaceIfVersion(row.id, row.version, wrapped, newKey)
    if not changed: queueForRecheck(row.id)`,
  check: "권한이 없는 조직의 컨텍스트로는 풀리지 않아야 한다. 중간 실패 후 다시 실행해도 이미 갱신한 행이 이전 키로 돌아가지 않는지 확인한다.",
  refs: [keys],
}];

labs["10.13"] = [{
  name: "메모 한 건의 소유권과 버전 검사",
  labels: ["수정 요청", "권한 확인", "조건부 수정", "결과 응답"],
  flow: [
    ["클라이언트", "API", "수정할 메모 ID·버전·본문을 보낸다."],
    ["API", "인증 계층", "검증된 회원 ID와 조직, 쓰기 권한을 확인한다."],
    ["API", "DB", "현재 회원·조직·버전 조건을 포함한 매개변수 쿼리로 갱신한다."],
    ["API", "클라이언트", "성공한 행이 한 건일 때만 완료 응답을 보낸다."],
  ],
  lang: "SQL · 바인딩 변수 사용",
  code: `UPDATE memo SET body = :body, version = version + 1
WHERE id = :id AND tenant_id = :session_tenant
  AND member_id = :session_member AND version = :version;`,
  check: "직접 만든 테스트 회원 두 명으로 본인·타인·다른 조직·이미 변경된 버전을 각각 확인한다. 관리자 전용 글 작성은 서버에서 별도 역할 정책도 적용한다.",
  refs: [owasp("OWASP 접근 제어", "Authorization")],
}];

labs["10.14"] = [{
  name: "쿠키 기반 메모 저장과 안전한 출력",
  labels: ["토큰 전달", "저장 요청", "검사·저장", "텍스트 출력"],
  flow: [
    ["서버", "브라우저", "세션 쿠키와 세션에 연결된 CSRF 토큰을 전달한다."],
    ["브라우저", "서버", "같은 출처의 POST 요청에 토큰을 별도 헤더로 보낸다."],
    ["서버", "DB", "세션·CSRF·출처·소유권과 입력을 검사한 뒤 저장한다."],
    ["브라우저", "화면", "서버가 반환한 사용자 입력을 텍스트로 표시한다."],
  ],
  lang: "브라우저 JavaScript · 예시 API 계약",
  code: `const response = await fetch("/api/memos", {
  method: "POST", credentials: "same-origin",
  headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
  body: JSON.stringify({ body: draft })
});
if (!response.ok) throw Error("저장 실패");
preview.textContent = (await response.json()).body;`,
  check: "서버의 토큰 검증이 전제다. 토큰이 없는 변경 요청은 실패해야 하며, HTML처럼 보이는 메모도 글자 그대로 표시돼야 한다.",
  refs: [owasp("OWASP CSRF 방어", "Cross-Site_Request_Forgery_Prevention"), owasp("OWASP XSS 방어", "Cross_Site_Scripting_Prevention")],
}];
