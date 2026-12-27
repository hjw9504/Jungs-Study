import {
  CpuChipIcon,
  GlobeAltIcon,
  Square3Stack3DIcon,
  CodeBracketIcon,
  SparklesIcon,
  CircleStackIcon,
  BoltIcon,
  QueueListIcon,
  CloudIcon,
  ShieldCheckIcon,
  ServerStackIcon,
  ChartBarIcon,
  BeakerIcon,
  CubeIcon,
  WrenchScrewdriverIcon,
  FolderIcon,
  BookmarkIcon,
  Squares2X2Icon,
  AcademicCapIcon,
  CommandLineIcon,
  LightBulbIcon,
} from "@heroicons/react/24/outline";
import type {StudyItem} from "./types";
import {stages, additions, securityAdditions} from "./data/curriculum";
import {reviews, reviewLevels} from "./data/review";
import {labs} from "./data/security";
import {foundations} from "./data/foundations";
import walkthroughData from "./data/walkthroughs.json";
import {questions} from "./data/questions";
import {cases} from "./data/cases";
import {highlights} from "./data/highlights";
import serverIdData from "./data/serverPageIds.json";
import pageIdData from "./data/interviewPageIds.json";
import topics from "./data/interview.json";

const pageIds: Record<string, number> = pageIdData;
const serverIds: Record<number, number> = serverIdData;
const walkthroughs: Record<string, StudyItem["walkthrough"]> = walkthroughData;

export const filters = [
  { id: "all", name: "전체 글", icon: Squares2X2Icon },
  { id: "saved", name: "북마크", icon: BookmarkIcon },
];
const partRows: [string, string, typeof AcademicCapIcon, number][] = [
  ["start", "개발 입문", AcademicCapIcon, 1],
  ["algo", "알고리즘 · 자료구조", Square3Stack3DIcon, 2],
  ["cs", "운영체제 · 컴퓨터 구조", CpuChipIcon, 0],
  ["jvm", "Java · JVM", CodeBracketIcon, 3],
  ["net", "네트워크", GlobeAltIcon, 1],
  ["db", "데이터베이스", CircleStackIcon, 5],
  ["spring", "Spring · JPA", SparklesIcon, 4],
  ["test", "테스트 · 성능 검증", BeakerIcon, 2],
  ["auth", "인증 · 보안", ShieldCheckIcon, 1],
  ["cache", "캐시 · NoSQL", BoltIcon, 3],
  ["msg", "메시지 큐 · 배치", QueueListIcon, 2],
  ["k8s", "클라우드 · 인프라", CloudIcon, 0],
  ["obs", "모니터링 · 관측성", ChartBarIcon, 4],
  ["ops", "장애 대응 · 트러블슈팅", WrenchScrewdriverIcon, 0],
  ["msa", "분산 시스템 · MSA", ServerStackIcon, 5],
  ["arch", "소프트웨어 아키텍처", CubeIcon, 3],
  ["ai", "AI Native Engineer", LightBulbIcon, 5],
  ["practice", "개발 실무 · 기술 리딩", CommandLineIcon, 1],
];
export const parts = partRows.map(([id, name, icon, color]) => ({
  id: "sec-" + id, slug: id, name, icon, color,
  before: reviews[id].before,
  question: reviews[id].question,
  order: reviews[id].groups.flatMap((group, index) =>
    group.split(" ").map(id => ({id, level: reviewLevels[index]}))
  ),
}));

export const customPart = (p: {id: string; name: string}) => ({ ...p, icon: FolderIcon, color: 2 });
export const matrix = {
  id: "matrix",
  slug: "matrix",
  name: "1분 복습",
  icon: AcademicCapIcon,
  color: 3,
};
type BundledItem = StudyItem & {pageId: number; sourcePageId: number};
const matrixTopic = topics.find(t => t.id === "matrix");
if (!matrixTopic) throw Error("Missing matrix topic");
export const sheet: BundledItem = {...matrixTopic, sourcePageId: pageIds.matrix, pageId: serverIds[pageIds.matrix]};

function articles(rows: string[][]) {
  return rows.map(([id, title, tags, basic, applied, advanced, question, answer]) => ({
    id, title, tags: tags.split("|"),
    sections: [basic, applied, advanced], question, answer,
    text: [basic, applied, advanced, question, answer].join(" "),
  }));
}

const byId = new Map<string, Omit<StudyItem, "part">>([
  ...topics,
  ...[...foundations, ...cases].map(item => ({
    ...item,
    text: [...item.sections, item.sample, item.question, item.answer].join(" "),
  })),
  ...articles([...additions, ...securityAdditions]),
].map(topic => [topic.id, topic]));

const stageById = new Map(stages.flatMap(stage => stage.ids.map(id => [id, stage])));

export const lessons: BundledItem[] = parts.flatMap(part => part.order.map(({id, level}, index) => {
  const stage = stageById.get(id);
  const topic = byId.get(id);
  if (!stage || !topic) throw Error("Missing lesson data for " + id);
  const review = {part: part.id, level, index};
  const [question, answer] = questions[id] || [topic.question, topic.answer];
  const examples = labs[id] || [];
  const summary = topic.highlights || highlights[id];
  const searchable = examples.flatMap(lab => [
    lab.name, ...lab.flow.flat(), lab.request, lab.browser, lab.lang, lab.code, lab.check,
  ]);
  return {
    ...topic, sourcePageId: pageIds[id], pageId: serverIds[pageIds[id]], question, answer, part: review.part, review, stage, examples,
    highlights: summary, walkthrough: walkthroughs[id],
    searchText: [stage.name, stage.years, question, answer, ...summary, ...searchable, ...Object.values(walkthroughs[id] ?? {})].join(" "),
    tags: id === "10.5" ? ["OAuth 2.0", ...(topic.tags ?? [])] : topic.tags,
  };
}));

export const previews: Record<string, [string, string]> = {
  1.1: [
    "프로세스와 스레드의 차이, 그리고 컨텍스트 스위칭",
    "프로세스와 스레드는 어떤 자원을 공유할까요? 메모리 구조와 실행 흐름을 살펴보고 컨텍스트 스위칭이 일어나는 과정을 정리합니다.",
  ],
  2.1: [
    "TCP 3-Way Handshake와 4-Way Handshake",
    "TCP 연결을 시작하고 종료할 때 주고받는 패킷을 따라가며 각 단계의 역할과 TIME_WAIT이 필요한 이유를 알아봅니다.",
  ],
  5.1: [
    "Spring의 동작 원리와 Bean 생명주기",
    "요청이 들어와 응답으로 돌아가기까지의 흐름을 따라가며 IoC와 의존성 주입, AOP 프록시의 역할을 정리합니다.",
  ],
};
