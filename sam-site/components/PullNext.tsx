"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { fadeTo, PULL } from "@/lib/go";

/** Keep scrolling past the bottom of the page and the next page opens. A thin line at the bottom fills as you pull. */
export default function PullNext({ href }: { href: string }) {
  const router = useRouter();
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    router.prefetch(href);
    let over = 0, idle = 0, gone = false, touchY: number | null = null;
    // A scroll still running from the page before (trackpad momentum) doesn't count: the wheel has to go quiet first.
    let armed = false, armT = window.setTimeout(() => { armed = true; }, 900);
    const atBottom = () => !!document.querySelector(".noscroll") || window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const show = () => { if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, over / PULL)})`; };
    const pull = (d: number) => {
      if (gone) return;
      over = Math.max(0, over + d);
      show();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => { over = 0; show(); }, 700);
      if (over >= PULL) { gone = true; fadeTo(router.push, href); }
    };
    const onWheel = (e: WheelEvent) => {
      if (!armed) { window.clearTimeout(armT); armT = window.setTimeout(() => { armed = true; }, 450); return; }
      if (e.deltaY > 0 && atBottom()) pull(e.deltaY);
      else if (e.deltaY < 0) { over = 0; show(); }
    };
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY; };
    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null || !atBottom()) return;
      const dy = touchY - e.touches[0].clientY;
      touchY = e.touches[0].clientY;
      if (dy > 0) pull(dy * 2.2);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.clearTimeout(idle);
      window.clearTimeout(armT);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [href, router]);

  return <span className="pull-bar" aria-hidden><span ref={bar} /></span>;
}
