// Keep the preview behind the same authentication flow as the development app.
const fs = require("node:fs");
fs.writeFileSync(
  "Jungs-Study.html",
  `<!doctype html>
<html lang="ko"><meta charset="utf-8"><title>Jungs Tech</title>
<body><h1>Jungs Tech</h1>
<p>프로젝트 폴더에서 <code>npm start</code>를 실행하면 로그인 없이 공부 글을 읽을 수 있습니다.</p>
<a href="http://localhost:3000/">공부 페이지 열기</a></body></html>
`
);
