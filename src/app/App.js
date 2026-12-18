import {lazy, Suspense} from "react";
import {useAuth} from "../features/auth/auth";
import Login from "../features/auth/Login";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource-variable/jetbrains-mono";
import "../styles/style.css";
import "../styles/reader.css";

const Study = lazy(() => import("../features/study/Study"));

export default function App() {
  const auth = useAuth();
  const loading = (
    <div className="signin" role="status">
      로그인 상태 확인 중…
    </div>
  );
  if (auth.checking) return loading;
  if (!auth.user) return <Login login={auth.login} message={auth.error} needsEmailVerify={auth.needsEmailVerify} verifyAdminCode={auth.verifyAdminCode} cancelAdminVerify={auth.cancelAdminVerify} />;
  return (
    <Suspense fallback={loading}>
      <Study key={auth.user} auth={auth} />
    </Suspense>
  );
}
