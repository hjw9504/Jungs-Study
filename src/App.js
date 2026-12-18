import {lazy, Suspense, useState} from "react";
import {BookOpenIcon} from "@heroicons/react/24/outline";
import {useAuth, providers, startSocial} from "./auth";
import ThemeToggle from "./ThemeToggle";
import "./style.css";

const Study = lazy(() => import("./Study"));

export default function App() {
  const auth = useAuth();
  const loading = (
    <div className="signin" role="status">
      로그인 상태 확인 중…
    </div>
  );
  if (auth.checking) return loading;
  if (!auth.user) return <Login login={auth.login} message={auth.error} />;
  return (
    <Suspense fallback={loading}>
      <Study key={auth.user} auth={auth} />
    </Suspense>
  );
}

function Login({login, message}) {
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
      <ThemeToggle />
      <section aria-label="로그인">
        <BookOpenIcon />
        <h1>Jungs Tech</h1>
        <p>Jungs 기술 블로그</p>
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
