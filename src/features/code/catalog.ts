// Public route metadata. Code is loaded only by the authenticated playground.
const rows: [string, string, string, string, number][] = [
  ["even-sum", "Java", "짝수만 골라 합계 구하기", "배열 · 반복문 · 조건문", 2],
  ["unique", "JavaScript", "중복을 제거하고 숫자순으로 정렬하기", "Set · 배열 · sort", 7],
  ["binary-search", "Java", "이진 탐색으로 회원 번호 찾기", "알고리즘 · 탐색", 8],
  ["group-orders", "JavaScript", "주문 상태별 건수 집계하기", "객체 · reduce", 39],
  ["max", "Java", "가장 긴 응답 시간 찾기", "최댓값 · 성능", 60],
  ["queue", "JavaScript", "먼저 들어온 작업부터 처리하기", "큐 · FIFO", 9],
  ["retry", "Java", "재시도 대기 시간 계산하기", "반복문 · 백오프", 105],
  ["lru", "JavaScript", "최근에 사용한 키만 남기기", "캐시 · Map · LRU", 12],
  ["fibonacci", "Java", "계단을 오르는 경우의 수", "동적 계획법 · DP", 10],
  ["latency", "JavaScript", "응답 시간의 95백분위 구하기", "통계 · p95", 96],
  ["capacity", "Java", "동시에 처리 중인 요청 수 추정하기", "처리량 · 지연", 126],
  ["cursor", "JavaScript", "마지막 ID로 다음 목록 조회하기", "페이지네이션 · 필터", 38],
];
export const catalog = rows.map(([id, language, title, tags, pageId]) => ({id, language, title, tags, pageId}));

export function searchCode(query: string) {
  const term = query.trim().toLowerCase();
  return catalog.filter(item => [item.title, item.language, item.tags].join(" ").toLowerCase().includes(term));
}
