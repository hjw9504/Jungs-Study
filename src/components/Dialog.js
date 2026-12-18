import { useEffect, useRef } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";

export function Dialog({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={e => { e.preventDefault(); close?.(); }} aria-label={title}>
      <div className="line">
        <h2>{title}</h2>
        <button aria-label="닫기" type="button" disabled={!close} onClick={close}>
          <XMarkIcon />
        </button>
      </div>
      {children}
    </dialog>
  );
}
