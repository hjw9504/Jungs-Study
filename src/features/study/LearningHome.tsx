import {lessons} from "./library";
import type {StudyData, StudyItem} from "./types";

export function dayNumber(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export default function LearningHome({data, groups, filter, select}: {
  data: StudyData; groups: {id: string; name: string; items: StudyItem[]}[];
  filter: string; select: (id: string) => void;
}) {
  const today = dayNumber();
  const days = data.activity || {};
  let streak = 0;
  while (days[today - streak]) streak++;
  const weekStart = today - (new Date().getDay() + 6) % 7;
  const week = new Set(Object.entries(days).filter(([day]) => Number(day) >= weekStart).flatMap(([, ids]) => ids));
  const done = lessons.filter(item => data.done.includes(item.id)).length;
  return (
    <section className="learning-home">
      <h1>내 학습</h1>
      <p>학습 완료 {done} / {lessons.length} · 이번 주 읽은 글 {week.size}개 · 연속 학습 {streak}일</p>
      <div className="activity" aria-label="최근 12주 학습 기록">
        {Array.from({length: 84}, (_, i) => {
          const day = today - 83 + i;
          const count = days[day]?.length || 0;
          const date = new Date(day * 86400000).toLocaleDateString("ko-KR", {timeZone: "UTC"});
          return <span key={day} title={date + " · " + count + "개"} data-level={Math.min(count, 3)} />;
        })}
      </div>
      <small>최근 12주 · 같은 날 읽은 글은 한 번만 집계해요.</small>
      <div className="learning-filters">
        {groups.map(group => (
          <button key={group.id} aria-pressed={filter === group.id} onClick={() => select(group.id)}>
            {group.name} <strong>{group.items.length}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
