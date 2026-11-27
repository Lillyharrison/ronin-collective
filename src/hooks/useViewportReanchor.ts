import { useEffect, useRef } from "react";

/**
 * iOS standalone apps can leave a fixed bar mid-screen after the visual
 * viewport changes (e.g. during a call). Force a reflow on resize/orientation.
 */
export function attachViewportReanchor(el: HTMLElement, win: Window = window): () => void {
  const vv = win.visualViewport;
  if (!vv) return () => {};
  let frame = 0;
  const reanchor = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      el.style.setProperty("bottom", "1px");
      void el.offsetHeight; // force layout
      el.style.removeProperty("bottom");
    });
  };
  vv.addEventListener("resize", reanchor);
  win.addEventListener("orientationchange", reanchor);
  return () => {
    cancelAnimationFrame(frame);
    vv.removeEventListener("resize", reanchor);
    win.removeEventListener("orientationchange", reanchor);
  };
}

export function useViewportReanchor<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!ref.current) return;
    return attachViewportReanchor(ref.current);
  }, []);
  return ref;
}
