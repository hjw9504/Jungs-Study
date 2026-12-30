import PasskeySettings from "./PasskeySettings";
import {useEffect} from "react";
import {
  ArrowRightIcon,
  ArrowRightOnRectangleIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import {PageLink} from "../study/PageLink";
import {tabById} from "../../app/routes";

import type {Auth} from "./auth";
import type {Navigate} from "../study/types";
import React from "react";

export default function Account({
  auth,
  navigate,
}: {
  auth: Auth;
  navigate: Navigate;
}) {
  useEffect(() => {
    const previous = document.title;
    document.title = "내 정보 | Jungs Tech";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <main className="account-page">
      <h1>내 정보</h1>
      <section aria-label="계정 정보">
        <div className="account-identity">
          <UserIcon aria-hidden="true" />
          <strong>{auth.name || auth.userId || "내 계정"}</strong>
          <small>{auth.isAdmin ? "관리자" : "회원"}</small>
        </div>
        <dl>
          <div>
            <dt>아이디</dt>
            <dd>{auth.userId || "표시할 정보 없음"}</dd>
          </div>
          <div>
            <dt>회원 번호</dt>
            <dd>{auth.user}</dd>
          </div>
        </dl>
      </section>
      {auth.authFetch && <PasskeySettings send={auth.authFetch} />}
      <div className="account-links">
        {["learning", "notes"].map((id) => {
          const tab = tabById(id);
          return (
            <PageLink key={id} path={tab.path} open={() => navigate(id)}>
              {tab.name}
              <ArrowRightIcon aria-hidden="true" />
            </PageLink>
          );
        })}
      </div>
      <button className="logout" onClick={auth.logout}>
        <ArrowRightOnRectangleIcon aria-hidden="true" />
        로그아웃
      </button>
    </main>
  );
}
