import type {RunRequest} from "./types";
import {runJava} from "./java";
import {runJavaScript} from "./javascript";

globalThis.onmessage = async ({data: {language, source}}: MessageEvent<RunRequest>) => {
  try {
    if (source.length > 20000) throw new Error("코드는 20,000자까지 실행할 수 있습니다.");
    const output = language === "Java" ? runJava(source) : await runJavaScript(source);
    globalThis.postMessage({output});
  } catch (error) {
    globalThis.postMessage({error: (error instanceof Error && error.message) || "코드를 실행할 수 없습니다."});
  }
};
