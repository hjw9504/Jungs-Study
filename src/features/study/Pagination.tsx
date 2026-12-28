import {
  ChevronDoubleLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDoubleRightIcon,
} from "@heroicons/react/24/outline";
import React from "react";

export const pageSize = 10;

export function pageForIndex(index: number) {
  return Math.floor(index / pageSize) + 1;
}

export function paginate<T>(results: T[], requested: number) {
  const total = Math.max(1, Math.ceil(results.length / pageSize));
  // Removing the final bookmark or note on a page can shrink the page count.
  const page = Math.min(requested, total);
  const start = (page - 1) * pageSize;
  return {page, total, items: results.slice(start, start + pageSize)};
}

export default function Pagination({
  pagination,
  change,
}: {
  pagination: {page: number; total: number};
  change: (next: {page: number}) => void;
}) {
  const {page, total} = pagination;
  if (total === 1) return null;
  const count = Math.min(5, total);
  const first = Math.max(1, Math.min(page - 2, total - count + 1));

  function arrow(label: string, Icon: typeof ChevronLeftIcon, target: number) {
    return (
      <button
        aria-label={label}
        title={label}
        disabled={target < 1 || target > total || target === page}
        onClick={() => change({page: target})}
      >
        <Icon aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="pagination" role="navigation" aria-label="페이지 이동">
      <small aria-live="polite">
        {page} / {total} 페이지
      </small>
      <div>
        {total > count && arrow("첫 페이지", ChevronDoubleLeftIcon, 1)}
        {arrow("이전 페이지", ChevronLeftIcon, page - 1)}
        {Array.from({length: count}, (_, i) => first + i).map((number) => (
          <button
            key={number}
            aria-label={number + "페이지"}
            aria-current={page === number ? "page" : undefined}
            onClick={() => change({page: number})}
          >
            {number}
          </button>
        ))}
        {arrow("다음 페이지", ChevronRightIcon, page + 1)}
        {total > count && arrow("마지막 페이지", ChevronDoubleRightIcon, total)}
      </div>
    </div>
  );
}
