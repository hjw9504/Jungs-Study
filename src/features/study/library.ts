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
import {stages} from "./data/curriculum";
import {reviews, reviewLevels} from "./data/review";


export const filters = [
  {id: "all", name: "전체 글", icon: Squares2X2Icon},
  {id: "saved", name: "북마크", icon: BookmarkIcon},
];
const partRows: [string, string, typeof AcademicCapIcon, number][] = [
  ["start", "개발 입문", AcademicCapIcon, 1],
  ["algo", "알고리즘 · 자료구조", Square3Stack3DIcon, 2],
  ["cs", "운영체제 · 컴퓨터 구조", CpuChipIcon, 0],
  ["jvm", "Java · JVM", CodeBracketIcon, 3],
  ["net", "네트워크", GlobeAltIcon, 1],
  ["db", "데이터베이스", CircleStackIcon, 5],
  ["spring", "Spring · JPA", SparklesIcon, 4],
  ["frontend", "프론트엔드 · 풀스택", CodeBracketIcon, 2],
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
  id: "sec-" + id,
  slug: id,
  name,
  icon,
  color,
  before: reviews[id].before,
  question: reviews[id].question,
  order: reviews[id].groups.flatMap((group, index) =>
    group.split(" ").map((id) => ({id, level: reviewLevels[index]}))
  ),
}));

export const customPart = (p: {id: string; name: string}) => ({
  ...p,
  icon: FolderIcon,
  color: 2,
});
export const matrix = {
  id: "matrix",
  slug: "matrix",
  name: "1분 복습",
  icon: AcademicCapIcon,
  color: 3,
};
type IndexedItem = StudyItem & {pageId: number; sourcePageId: number};
export const lessons: IndexedItem[] = [];
export let sheet: IndexedItem;
const stageById = new Map(stages.flatMap(stage => stage.ids.map(id => [id, stage])));

// The API decides which pages exist. The course defines their reading order.
export function setLessons(topics: Map<string, IndexedItem>) {
  const matrixTopic = topics.get(matrix.id);
  if (!matrixTopic) throw Error("복습표를 찾을 수 없습니다.");
  const ordered = parts.flatMap(part => part.order.flatMap(({id, level}, index) => {
    const stage = stageById.get(id);
    const topic = topics.get(id);
    if (!stage || !topic || topic.part !== part.id) return [];
    return [{...topic, review: {part: part.id, level, index}, stage,
      searchText: [stage.name, stage.years, topic.searchText].join(" ")}];
  }));
  if (!ordered.length) throw Error("공개 학습 글이 없습니다.");
  lessons.splice(0, lessons.length, ...ordered);
  sheet = matrixTopic;
}
