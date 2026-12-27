export type Language = "Java" | "JavaScript";

export interface Draft {
  source: string;
  memo: string;
}

export type CodeSession = {language: Language} & Partial<Record<Language, Draft>>;
export interface EditorCallbacks {
  source: string;
  onChange: (source: string) => void;
  onRun: () => void;
}
export interface RunRequest {
  language: Language;
  source: string;
}
export type RunResult = {output: string; error?: never} | {error: string; output?: never};
