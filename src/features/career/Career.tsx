import {useState} from "react";
import {PlusIcon, XMarkIcon, FolderIcon} from "@heroicons/react/24/outline";
import {requestCareer, useRecords} from "./careers";
import {requestProfile, profileStages} from "./profiles";
import ResumeBody from "./ResumeBody";
import {Dialog} from "../../components/Dialog";

import type {AuthFetch} from "../auth/auth";
import type {Navigate} from "../study/types";
import type {CareerData, CareerEntry, SavedEntry} from "./types";
import React from "react";

export default function Career({
  authFetch,
  tab,
  data,
  update,
  drawer,
  toggle,
  query,
  navigate,
  stage,
  onStage,
}: {
  authFetch: AuthFetch;
  tab: "jobs" | "resume";
  data: CareerData;
  update: (patch: CareerData) => boolean;
  drawer: boolean;
  toggle: (open: boolean) => void;
  query: string;
  navigate: Navigate;
  stage: string;
  onStage: (stage: string) => void;
}) {
  const jobs = tab === "jobs";
  const title = jobs ? "채용 공고" : "이력서 준비";
  const [draft, edit] = useState<CareerEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<CareerEntry | null>(null);
  const [notice, setNotice] = useState("");
  const careers = useRecords(authFetch, requestCareer);
  const profiles = useRecords(authFetch, requestProfile, !jobs);
  const list = jobs ? careers : profiles;
  const request = jobs ? requestCareer : requestProfile;
  const links = data.profileJobs || {};
  const local = data.jobs || [];
  const openings = careers.rows.concat(local);
  const records: SavedEntry[] = jobs
    ? openings
    : [
        ...profiles.rows.map((row) => ({...row, job: links[row.id]})),
        ...(data.resume || []),
      ];
  const stages = jobs
    ? [
        ...new Set(
          [
            "관심",
            "지원 완료",
            "면접",
            "합격",
            "불합격",
            ...openings.map((x) => x.stage),
            draft?.stage,
          ].filter((stage): stage is string => !!stage)
        ),
      ]
    : [
        ...new Set([
          ...Object.values(profileStages),
          ...(data.resume || []).map((x) => x.stage).filter(Boolean),
        ]),
      ];
  const jobName = (id?: string) => openings.find((x) => x.id === id)?.title;
  const missingJob = careers.loading
    ? "공고 확인 중…"
    : careers.error
    ? "공고 조회 실패"
    : "삭제된 공고";
  const visible = records.filter(
    (x) =>
      (stage === "전체" || stage === x.stage) &&
      [x.title, x.text, x.stage, x.deadline, jobName(x.job)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  );
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  function editEntry(row: CareerEntry) {
    setPreview(null);
    if (!jobs && !row.remote) edit({...row, stage: profileStages.ACTIVE});
    else edit(row);
  }
  function start(entry: CareerEntry, viewOnly = false) {
    setError("");
    setNotice("");
    const open = viewOnly ? setPreview : editEntry;
    const {id} = entry;
    if (!entry.remote || !id) return open(entry);
    run(async () => {
      const row = await request(authFetch, "GET", id);
      open({...row, job: entry.job});
    });
  }
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft?.title?.trim() || busy) return;
    run(async () => {
      const id = draft.remote ? draft.id : undefined;
      const row = await request(authFetch, id ? "PUT" : "POST", id, draft);
      const legacy = draft.id && !draft.remote;
      if (jobs && legacy && row) {
        update({
          jobs: local.filter((x) => x.id !== draft.id),
          resume: (data.resume || []).map((x) =>
            x.job === draft.id ? {...x, job: row.id} : x
          ),
          profileJobs: Object.fromEntries(
            Object.entries(links).map(([key, job]) => [
              key,
              job === draft.id ? row.id : job,
            ])
          ),
        });
      }
      if (!jobs && row && (legacy || draft.job !== links[row.id])) {
        const profileJobs = {...links};
        if (draft.job) profileJobs[row.id] = draft.job;
        else delete profileJobs[row.id];
        update({
          profileJobs,
          ...(legacy && {
            resume: data.resume?.filter((x) => x.id !== draft.id),
          }),
        });
      }
      if (row) list.changed(id, row);
      else {
        list.reload();
        if (legacy || draft.job) {
          setNotice(
            "저장 후 이력서 번호를 받지 못했습니다. 목록에서 새 이력서를 확인하고 필요한 공고를 다시 연결해 주세요."
          );
        }
      }
      finish();
    });
  }
  function finish() {
    edit(null);
    navigate(tab);
  }
  function remove(entry: SavedEntry) {
    if (!window.confirm("삭제하시겠어요?")) return;
    if (!entry.remote) {
      update({[tab]: (data[tab] || []).filter((x) => x.id !== entry.id)});
      return;
    }
    run(async () => {
      await request(authFetch, "DELETE", entry.id);
      if (!jobs && links[entry.id]) {
        const profileJobs = {...links};
        delete profileJobs[entry.id];
        update({profileJobs});
      }
      list.changed(entry.id);
    });
  }
  function bind(k: "title" | "text" | "stage" | "url" | "deadline" | "job") {
    if (!draft) throw Error("Missing career draft");
    return {
      disabled: busy,
      value: draft[k] || "",
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >
      ) => edit({...draft, [k]: e.target.value}),
    };
  }
  return (
    <>
      <aside className={drawer ? "open" : ""}>
        <div className="line">
          {jobs ? "지원 현황" : "이력서 상태"}
          <button
            className="mobile"
            onClick={() => toggle(false)}
            aria-label="닫기"
          >
            <XMarkIcon />
          </button>
        </div>
        {["전체", ...stages].map((s) => (
          <button
            key={s}
            className={stage === s ? "on" : ""}
            onClick={() => {
              onStage(s);
              toggle(false);
            }}
          >
            <FolderIcon />
            {s}
            <small>
              {records.filter((x) => s === "전체" || x.stage === s).length}
            </small>
          </button>
        ))}
      </aside>
      <main>
        <div className="hero">
          <div>
            <span>{jobs ? "JOB TRACKER" : "RESUME"}</span>
            <h1>{title}</h1>
            <p>
              {jobs
                ? "관심 공고와 지원 일정을 한곳에서 관리하세요."
                : "지원할 직무에 맞춰 경험과 성과를 정리하세요."}
            </p>
          </div>
          <img
            src={
              process.env.PUBLIC_URL +
              (jobs ? "/job-search.svg" : "/resume-editor.svg")
            }
            alt=""
          />
        </div>
        <div className="line heading">
          <h2>
            {stage} <em>{visible.length}</em>
          </h2>
          <button className="primary" onClick={() => start({stage: stages[0]})}>
            <PlusIcon />
            {jobs ? "공고 추가" : "이력서 작성"}
          </button>
        </div>
        {careers.loading && <p role="status">채용 공고를 불러오는 중…</p>}
        {careers.error && (
          <p role="alert">
            {careers.error} <button onClick={careers.reload}>다시 시도</button>
          </p>
        )}
        {!jobs && profiles.loading && (
          <p role="status">이력서를 불러오는 중…</p>
        )}
        {!jobs && profiles.error && (
          <p role="alert">
            {profiles.error}{" "}
            <button onClick={profiles.reload}>다시 시도</button>
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        {!draft && error && (
          <p role="alert">
            {error}{" "}
            <button
              onClick={() => {
                setError("");
                list.reload();
              }}
            >
              목록 새로고침
            </button>
          </p>
        )}
        {visible.map((x) => (
          <section
            key={(x.remote ? "server:" : "local:") + x.id}
            className="record"
          >
            <span className="label tone0">{x.stage}</span>
            {!jobs && !x.remote && <small> · 이 브라우저에만 저장됨</small>}
            <h2>{x.title}</h2>
            {x.deadline && <p>지원 마감 · {x.deadline}</p>}
            {x.job && <p>연결 공고 · {jobName(x.job) || missingJob}</p>}
            {jobs ? (
              <p className="plain">{x.text}</p>
            ) : (
              <ResumeBody body={x.text} excerpt />
            )}
            <div className="actions">
              {jobs && x.url && /^https?:\/\//i.test(x.url) && (
                <a href={x.url} target="_blank" rel="noreferrer">
                  공고 보기 ↗
                </a>
              )}
              {!jobs && (
                <button onClick={() => start(x, true)}>상세 보기</button>
              )}
              <button onClick={() => start(x)}>수정</button>
              <button onClick={() => remove(x)}>삭제</button>
            </div>
          </section>
        ))}
        {!visible.length && !list.loading && !list.error && (
          <p className="empty">
            {query || stage !== "전체"
              ? "해당하는 항목이 없습니다."
              : jobs
              ? "관심 있는 채용 공고를 추가해 보세요."
              : "첫 이력서를 작성해 보세요."}
          </p>
        )}
      </main>
      {busy && !draft && (
        <Dialog title={jobs ? "채용 공고 처리 중…" : "이력서 처리 중…"} />
      )}
      {preview && (
        <Dialog title="이력서 상세" close={() => setPreview(null)}>
          <article className="resume-detail">
            <span className="label tone0">{preview.stage}</span>
            <h2>{preview.title}</h2>
            {preview.job && (
              <p>연결 공고 · {jobName(preview.job) || missingJob}</p>
            )}
            <ResumeBody body={preview.text} />
            <button className="primary" onClick={() => editEntry(preview)}>
              수정
            </button>
          </article>
        </Dialog>
      )}
      {draft && (
        <Dialog
          title={title}
          close={
            busy
              ? null
              : () => {
                  edit(null);
                  setError("");
                }
          }
        >
          <form onSubmit={save}>
            <label>
              {jobs ? "회사 · 직무" : "이력서 제목"}
              <input
                required
                maxLength={jobs ? 255 : undefined}
                {...bind("title")}
              />
            </label>
            <label>
              상태
              <select {...bind("stage")}>
                {(jobs ? stages : Object.values(profileStages)).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {jobs ? (
              <>
                <label>
                  공고 링크
                  <input
                    maxLength={255}
                    type="url"
                    pattern="https?://.+"
                    placeholder="https://"
                    {...bind("url")}
                  />
                </label>
                <label>
                  마감일
                  <input
                    type={
                      draft.deadline &&
                      !/^\d{4}-\d{2}-\d{2}$/.test(draft.deadline)
                        ? "text"
                        : "date"
                    }
                    maxLength={255}
                    {...bind("deadline")}
                  />
                </label>
              </>
            ) : (
              <label>
                지원 공고
                <select {...bind("job")}>
                  <option value="">연결 안 함</option>
                  {draft.job && !jobName(draft.job) && (
                    <option value={draft.job}>{missingJob}</option>
                  )}
                  {openings.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {jobs ? "메모" : "이력서 내용"}
              <textarea
                className={jobs ? undefined : "resume-body"}
                maxLength={jobs ? 500 : undefined}
                {...bind("text")}
                placeholder={
                  jobs
                    ? "자격 요건, 우대 사항, 준비할 서류"
                    : "자기소개, 핵심 기술, 프로젝트별 역할과 성과를 적어 보세요."
                }
              />
            </label>
            <small>
              {!jobs
                ? draft.id && !draft.remote
                  ? "저장하면 기존 이력서를 서버로 옮깁니다. 공고 연결은 이 브라우저에만 저장됩니다."
                  : "이력서는 내 계정에, 공고 연결은 이 브라우저에 저장됩니다."
                : draft.id && !draft.remote
                ? "저장하면 기존 공고를 서버로 옮깁니다."
                : "내 계정에 공고가 저장됩니다."}
            </small>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              disabled={busy || !draft?.title?.trim()}
            >
              {busy ? "저장 중…" : "저장"}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
