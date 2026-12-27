import type {AuthFetch} from "../auth/auth";

export interface CareerEntry {
  id?: string;
  stage: string;
  remote?: boolean;
  title?: string;
  text?: string;
  url?: string;
  deadline?: string;
  job?: string;
}

export type SavedEntry = CareerEntry & {id: string};

export interface CareerData {
  jobs?: SavedEntry[];
  resume?: SavedEntry[];
  profileJobs?: Record<string, string>;
}

export type ListRecords = (fetch: AuthFetch, method: "GET") => Promise<SavedEntry[]>;
