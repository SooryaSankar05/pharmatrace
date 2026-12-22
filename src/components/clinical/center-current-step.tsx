"use client";

import { useEffect, useRef } from "react";

/** Scrolls the step list (the element just before this one) so the current step is visible on narrow screens. */
export function CenterCurrentStep() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const list = ref.current?.previousElementSibling as HTMLElement | null;
    const here = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (list && here) list.scrollLeft = here.offsetLeft - (list.clientWidth - here.offsetWidth) / 2;
  }, []);
  return <span ref={ref} hidden />;
}
