import type {CareerData} from "../career/types";
import type {ItemId} from "../../app/routes";
import type {stages} from "./data/curriculum";

export interface StudyView {
  tab: string;
  filter: string;
  course: string;
  id: ItemId | null;
  page: number;
  query: string;
  grid: boolean;
  quiz: boolean;
}

export type Navigate = (tab: string, filter?: string, id?: ItemId | null) => void;
export type ChangeView = (patch: Partial<StudyView>, options?: {push?: boolean; preserveScroll?: boolean}) => void;

export interface Lab {
  name: string;
  flow: string[][];
  labels: string[];
  request?: string;
  browser?: string;
  lang: string;
  code: string;
  check: string;
  refs: string[][];
}

export interface StudyItem {
  id: string;
  part: string;
  title: string;
  text: string;
  pageId?: number;
  sourcePageId?: number;
  kind?: "blog" | "notes";
  destination?: "local" | "server";
  memoId?: number;
  sourceId?: string;
  sourceTitle?: string;
  date?: string | number;
  tags?: string[];
  summary?: string;
  searchText?: string;
  published?: boolean;
  server?: boolean;
  content?: unknown;
  outline?: boolean;
  stage?: typeof stages[number];
  review?: {index: number; level: string; part: string};
  html?: string;
  sections?: string[];
  highlights?: string[];
  question?: string;
  answer?: string;
  sample?: string;
  ref?: string[];
  hasLabs?: boolean;
  examples?: Lab[];
  walkthrough?: {scene: string; why: string; question: string; answer: string};
}

export interface Rating {
  label: string;
  due: number;
}

export interface StudyData extends CareerData {
  items: StudyItem[];
  folders: {id: string; name: string}[];
  saved: string[];
  done: string[];
  recent?: string[];
  activity?: Record<number, string[]>;
  ratings?: Record<string, Rating>;
  memoLinks?: Record<string, {sourceId: string; sourceTitle: string}>;
}
