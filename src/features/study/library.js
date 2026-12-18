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
} from "@heroicons/react/24/outline";
import topics from "./data/interview.json";

export const tabs = [
  { id: "blog", name: "공부 기록" },
  { id: "interview", name: "기술면접 백과" },
  { id: "jobs", name: "채용 공고", adminOnly: true },
  { id: "resume", name: "이력서 준비", adminOnly: true },
  { id: "notes", name: "내 메모" },
];
export const filters = [
  { id: "all", name: "전체 글", icon: Squares2X2Icon },
  { id: "saved", name: "북마크", icon: BookmarkIcon },
];
export const parts = [
  ["cs", "운영체제 · 컴퓨터 구조", CpuChipIcon],
  ["net", "네트워크", GlobeAltIcon],
  ["algo", "알고리즘 · 자료구조", Square3Stack3DIcon],
  ["jvm", "Java · JVM", CodeBracketIcon],
  ["spring", "Spring · JPA", SparklesIcon],
  ["db", "데이터베이스", CircleStackIcon],
  ["cache", "캐시 · NoSQL", BoltIcon],
  ["msg", "메시지 큐 · 배치", QueueListIcon],
  ["k8s", "클라우드 · 인프라", CloudIcon],
  ["auth", "인증 · 보안", ShieldCheckIcon],
  ["msa", "분산 시스템 · MSA", ServerStackIcon],
  ["obs", "모니터링 · 관측성", ChartBarIcon],
  ["test", "테스트 · 성능 검증", BeakerIcon],
  ["arch", "소프트웨어 아키텍처", CubeIcon],
  ["ops", "장애 대응 · 트러블슈팅", WrenchScrewdriverIcon],
].map(([id, name, icon], i) => ({
  id: "sec-" + id,
  name,
  icon,
  color: [0, 1, 2, 3, 4, 5, 3, 2, 0, 1, 5, 4, 2, 3, 0][i],
}));
export const customPart = (p) => ({ ...p, icon: FolderIcon, color: 2 });
export const matrix = {
  id: "matrix",
  name: "1분 복습",
  icon: AcademicCapIcon,
  color: 3,
};
export const lessons = topics.filter((t) => t.id !== "matrix");
export const sheet = topics.at(-1);
const first = ["1.1", "2.1", "5.1", "6.1"];
export const feed = [
  ...first.map((id) => lessons.find((t) => t.id === id)),
  ...lessons.filter((t) => !first.includes(t.id)),
];
export const previews = {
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
