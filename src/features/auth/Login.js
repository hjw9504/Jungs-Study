import {useState} from "react";
import {providers, startSocial} from "./auth";
import ThemeToggle, {useTheme} from "../../components/ThemeToggle";

export default function Login({login, message}) {
  const theme = useTheme();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const fields = new FormData(e.currentTarget);
    try {
      await login(fields.get("id").trim(), fields.get("password"));
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? "로그인 서버 연결을 확인해 주세요."
          : err.message
      );
      setBusy(false);
    }
  }
  return (
    <main className="signin">
      <ThemeToggle {...theme} />
      <section aria-label="로그인">
        <h1><img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />Jungs Tech</h1>
        <p>백엔드 개발 노트와 기술면접 백과</p>
        <form onSubmit={submit}>
          <label>
            아이디
            <input required name="id" autoComplete="username" />
          </label>
          <label>
            비밀번호
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          {(error || message) && <p role="alert">{error || message}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "로그인 중…" : "로그인"}
          </button>
        </form>
        <div className="divider">간편 로그인</div>
        <div className="providers">
          {Object.entries(providers).map(([key, name]) => (
            <button
              key={key}
              className={key}
              disabled={busy}
              onClick={() => window.location.assign(startSocial(key))}
            >
              {name}로 로그인
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
