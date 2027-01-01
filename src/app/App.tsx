import {useEffect, useLayoutEffect, useReducer} from "react";
import {ArrowLeftIcon} from "@heroicons/react/24/outline";
import {loginDestination, loginRoute, routeAt} from "./routes";
import ThemeToggle, {useTheme} from "../components/ThemeToggle";
import {useAuth} from "../features/auth/auth";
import Login from "../features/auth/Login";
import {rememberReading} from "../features/study/readingReturn";
import Study from "../features/study/Study";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource-variable/jetbrains-mono";
import "../styles/style.css";
import "../styles/reader.css";
import "../features/auth/login.css";

function NotFound() {
  const theme = useTheme();
  useEffect(() => {
    const previous = document.title;
    document.title = "404 · 페이지를 찾을 수 없습니다 | Jungs Tech";
    return () => { document.title = previous; };
  }, []);
  return (
    <main className="signin not-found">
      <ThemeToggle {...theme} />
      <section>
        <div className="brand"><img src="/favicon.svg" alt="" />Jungs Tech</div>
        <div className="error-code"><strong>404</strong></div>
        <h1>페이지를 찾을 수 없습니다</h1>
        <p>주소가 잘못되었거나 페이지가 이동했을 수 있어요.</p>
        <a className="primary" href="/"><ArrowLeftIcon aria-hidden="true" />홈으로 돌아가기</a>
      </section>
    </main>
  );
}

export default function App() {
  const auth = useAuth();
  const [, readLocation] = useReducer(n => n + 1, 0);
  const route = routeAt(window.location.pathname);
  const authHash = ["#register", "#recover"].includes(window.location.hash);
  const needsLogin = !auth.user && route !== loginRoute &&
    (!route?.public || authHash || auth.socialSignup || auth.error);
  function openLogin(returnTab: string, register = false) {
    const current = routeAt(window.location.pathname);
    const target = current?.id === returnTab ? current : null;
    rememberReading(target);
    window.history.pushState({returnTab, returnPageId: target?.pageId, returnPart: target?.filter}, "", loginRoute.path + (register ? "#register" : ""));
    readLocation();
  }
  function browse() {
    rememberReading();
    window.history.pushState(null, "", "/");
    auth.dismissError();
    readLocation();
  }
  const signedInAtLogin = auth.user && route === loginRoute;

  useLayoutEffect(() => {
    window.addEventListener("popstate", readLocation);
    return () => window.removeEventListener("popstate", readLocation);
  }, []);

  useLayoutEffect(() => {
    if (auth.checking) return;
    if (needsLogin) {
      const guide = !!route && new URLSearchParams(window.location.search).has("guide");
      const hash = route && ["#register", "#recover"].includes(window.location.hash) ? window.location.hash : "";
      window.history.replaceState({returnTab: route?.id, returnPageId: route?.pageId, returnPart: route?.filter, guide}, "", loginRoute.path + hash);
    } else if (signedInAtLogin) {
      window.history.replaceState(null, "", loginDestination());
    } else return;
    readLocation();
  }, [auth.checking, route, needsLogin, signedInAtLogin]);

  const loading = (
    <div className="signin" role="status">
      로그인 상태 확인 중…
    </div>
  );
  if (auth.checking || needsLogin || signedInAtLogin) return loading;
  if (!route || route.missing) return <NotFound />;
  if (route === loginRoute) return (
    <Login browse={browse} login={auth.login} loginWithPasskey={auth.loginWithPasskey} message={auth.error} socialSignup={auth.socialSignup}
      needsEmailVerify={auth.needsEmailVerify} verifyAdminCode={auth.verifyAdminCode}
      resendAdminCode={auth.resendAdminCode} cancelAdminVerify={auth.cancelAdminVerify} />
  );
  return <Study key={auth.user} auth={auth} openLogin={openLogin} />;
}
