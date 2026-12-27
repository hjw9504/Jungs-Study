import {useEffect, useState} from "react";

export const RUN_LIMIT = 10;

function remainingRuns(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return RUN_LIMIT;
    const used = Number(raw);
    if (Number.isInteger(used) && used >= 0 && used <= RUN_LIMIT && String(used) === raw)
      return RUN_LIMIT - used;
  } catch {
    // Storage may be unavailable in a restricted browser context.
  }
  return null;
}

export function useRunQuota(memberId: string) {
  const key = "jungs.study.code.runs." + memberId;
  const [remaining, setRemaining] = useState(() => remainingRuns(key));

  useEffect(() => {
    function refresh(event: StorageEvent | PageTransitionEvent) {
      if (!("key" in event) || !event.key || event.key === key) setRemaining(remainingRuns(key));
    }
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [key]);

  // Serialize the read and reservation across tabs. Only the count is persisted.
  async function requestRun(signal: AbortSignal, start: () => void) {
    function reserve() {
      if (signal.aborted) return;
      const left = remainingRuns(key);
      if (!left) {
        setRemaining(left);
        return false;
      }
      const used = RUN_LIMIT - left;
      localStorage.setItem(key, String(used + 1));
      try {
        start();
      } catch (error) {
        // A worker that could not receive the request did not run any code.
        localStorage.setItem(key, String(used));
        throw error;
      }
      setRemaining(left - 1);
      return true;
    }
    try {
      return navigator.locks ? await navigator.locks.request(key, {signal}, reserve) : reserve();
    } catch (error) {
      if (signal.aborted) return;
      setRemaining(remainingRuns(key));
      throw error;
    }
  }

  return {remaining, requestRun};
}
