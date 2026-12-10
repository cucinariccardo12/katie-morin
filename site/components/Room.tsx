"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { glowUrl } from "@/lib/img";
import { getMode, setMode } from "@/lib/mode";
import { useRouter } from "next/navigation";
import { fadeTo, PULL } from "@/lib/go";

export type HangWork = { slug: string; title: string; kind: "painting" | "light"; src: string; w: number; h: number; year: number | null; price: string };

/** How tall each piece hangs, relative to the others (1 = a large canvas). The photos don't give real sizes, so this is
 *  an eye judgement from how they sit in their rooms; anything new hangs at 1 (portrait) or 0.6 (landscape). */
const REL: Record<string, number> = {
  orbit: 1, drift: 0.96, spritz: 0.96, pools: 0.6, tide: 0.7,
  "glow-i": 1.04, "glow-iii": 1.26, "glow-iv": 1.26, "glow-ii": 0.52,
};
const relOf = (w: HangWork) => REL[w.slug] ?? (w.w > w.h ? 0.6 : 1);

function useRoomSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, set] = useState({ w: 1200, h: 760 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => set({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** One continuous wall: the paintings, a breath, then the light works. `centers` are each piece's middle from the
 *  row's left edge; `door` is the point between the two where the room's lights go out. */
function layout(works: HangWork[], W: number, H: number) {
  const mobile = W < 700;
  const u = mobile ? H * 0.34 : H * 0.48;
  const gap = mobile ? W * 0.18 : Math.max(80, W * 0.09);
  const items = works.map((w) => ({ w, height: relOf(w) * u, width: relOf(w) * u * (w.w / w.h), before: 0 }));
  const centers: number[] = [];
  let x = 0, door = -1;
  items.forEach((it, i) => {
    if (i > 0 && it.w.kind === "light" && items[i - 1].w.kind !== "light") {
      it.before = gap * 1.4;
      x += it.before;
      door = (centers[i - 1] + x + it.width / 2) / 2;
    }
    centers.push(x + it.width / 2);
    x += it.width + gap;
  });
  const firstLight = items.findIndex((it) => it.w.kind === "light");
  return { items, gap, centers, rowW: x - gap, door, firstLight };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function Room({ works }: { works: HangWork[]; name?: string }) {
  const roomRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const pullRef = useRef<HTMLSpanElement>(null);
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const { w: W, h: H } = useRoomSize(roomRef);
  // Paintings first, then the light works, each keeping its own order.
  const ordered = [...works.filter((w) => w.kind !== "light"), ...works.filter((w) => w.kind === "light")];
  const L = layout(ordered, W, H);
  const LRef = useRef(L);
  LRef.current = L;
  const sizeRef = useRef({ W, H });
  sizeRef.current = { W, H };
  let lightIndex = 0;

  /* The camera: `target` is the point on the wall the visitor has scrolled to, `f` follows it softly. Scrolling,
     dragging, swiping and the arrow keys move the target; the page itself never scrolls. Walking past the last
     painting turns the room's lights off; walking back turns them on. The switch does the same and walks you there. */
  useEffect(() => {
    const room = roomRef.current, scene = sceneRef.current;
    if (!room || !scene) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ends = () => { const c = LRef.current.centers; return [c[0] ?? 0, c[c.length - 1] ?? 0]; };
    // The walk always starts at the first painting with the room's lights on: the dark half comes at the end.
    let selfSwitch = false, gliding = false;
    if (getMode() === "dark") { document.documentElement.dataset.mode = "light"; try { localStorage.setItem("km-mode", "light"); } catch {} window.dispatchEvent(new Event("km-mode")); }
    let target = ends()[0], f = target, prevF = f, tilt = 0, raf = 0;
    let px = 0, py = 0, mx = 0, my = 0, snapT = 0;
    // Keep walking past the end of the wall and the About page opens.
    let over = 0, overIdle = 0, gone = false;
    routerRef.current.prefetch("/about");
    const pullOn = (d: number) => {
      if (gone) return;
      over = Math.max(0, over + d);
      window.clearTimeout(overIdle);
      overIdle = window.setTimeout(() => { over = 0; }, 700);
      if (over >= PULL) { gone = true; fadeTo(routerRef.current.push, "/about"); }
    };
    let drag: { x: number; t0: number; moved: number } | null = null;

    const nearest = (x: number) => LRef.current.centers.reduce((b, c) => (Math.abs(c - x) < Math.abs(b - x) ? c : b), x);
    const move = (dx: number) => {
      const [a, b] = ends();
      target = clamp(target + dx, a, b);
      window.clearTimeout(snapT);
      snapT = window.setTimeout(() => { target = nearest(target); }, 200);
    };
    const step = (dir: 1 | -1) => {
      const c = LRef.current.centers;
      const i = c.indexOf(nearest(target));
      target = c[clamp(i + dir, 0, c.length - 1)];
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 1.1;
      const [, b] = ends();
      if (d > 0 && target >= b - 1 && Math.abs(f - b) < 30) { pullOn(d); return; }
      if (d < 0) over = 0;
      move(d);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") step(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") step(-1);
      else return;
      e.preventDefault();
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest(".switch")) return;
      drag = { x: e.clientX, t0: target, moved: 0 };
    };
    const onPointer = (e: PointerEvent) => {
      const r = room.getBoundingClientRect();
      if (e.pointerType === "mouse") { mx = ((e.clientX - r.left) / r.width - 0.5) * 2; my = ((e.clientY - r.top) / r.height - 0.5) * 2; }
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.moved = Math.max(drag.moved, Math.abs(dx));
      if (drag.moved > 6) {
        const [a, b] = ends();
        const raw = drag.t0 - dx * 1.6;
        target = clamp(raw, a, b);
        over = raw > b ? (raw - b) * 1.5 : 0;
      }
    };
    const onUp = () => {
      if (drag && drag.moved > 6) {
        const stop = (ev: MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); };
        room.addEventListener("click", stop, { capture: true, once: true });
        window.setTimeout(() => room.removeEventListener("click", stop, { capture: true }), 50);
        target = nearest(target);
        if (over >= PULL * 0.5) { over = PULL; pullOn(0); } else over = 0;
      }
      drag = null;
    };
    const onLeave = () => { mx = 0; my = 0; };
    // The switch (or L) was used: start that half of the wall from its beginning.
    const onMode = () => {
      if (selfSwitch) { selfSwitch = false; return; }
      const l = LRef.current;
      if (getMode() === "dark" && l.firstLight >= 0) target = l.centers[l.firstLight];
      else target = l.centers[0] ?? 0;
      window.clearTimeout(snapT);
      gliding = true; // don't let the walk back across the doorway flip the lights again
    };

    const tick = () => {
      const { W } = sizeRef.current;
      const l = LRef.current;
      f += (target - f) * (reduce ? 1 : 0.08);
      const row = rowRef.current;
      if (row) {
        // Centre the piece you're on, but never pull the wall's ends in from the edges: the walk starts with the first
        // painting hung on the left and ends with the last light work on the right.
        const pad = Math.max(40, W * 0.07);
        const padR = pad;
        const x = l.rowW + pad + padR <= W ? (W - l.rowW) / 2 : clamp(W / 2 - f, W - padR - l.rowW, pad);
        row.style.transform = `translate3d(${(x - Math.min(over, PULL) * 0.14).toFixed(2)}px,0,0)`;
        const kids = row.children as HTMLCollectionOf<HTMLElement>;
        for (let i = 0; i < kids.length; i++) {
          const d = (l.centers[i] - f) / (W * 0.55);
          const near = Math.max(0, 1 - Math.abs(d));
          const lift = near * near;
          kids[i].style.transform = `translateZ(${(lift * 64).toFixed(2)}px) rotateY(${clamp(-d * 15, -22, 22).toFixed(2)}deg)`;
          kids[i].style.setProperty("--lift", lift.toFixed(3));
          kids[i].dataset.focus = lift > 0.72 ? "1" : "0";
        }
      }
      // Crossing the doorway between the paintings and the light works flips the room's lights.
      if (gliding && Math.abs(target - f) < 4) gliding = false;
      if (l.door >= 0 && !gliding) {
        const dark = getMode() === "dark";
        if (!dark && f > l.door + 30) { selfSwitch = true; setMode("dark"); }
        else if (dark && f < l.door - 30) { selfSwitch = true; setMode("light"); }
      }
      const v = f - prevF; prevF = f;
      tilt += (clamp(-v * 0.08, -5, 5) - tilt) * 0.12;
      px += (mx - px) * 0.06; py += (my - py) * 0.06;
      if (!reduce) scene.style.transform = `rotateY(${(-px * 3 + tilt).toFixed(3)}deg) rotateX(${(py * 1.4).toFixed(3)}deg)`;
      const [a, b] = ends();
      if (pullRef.current) pullRef.current.style.transform = `scaleX(${Math.min(1, over / PULL).toFixed(3)})`;
      if (barRef.current) barRef.current.style.transform = `scaleX(${(b > a ? Math.max(0.004, (f - a) / (b - a)) : 1).toFixed(4)})`;
      raf = requestAnimationFrame(tick);
    };

    room.addEventListener("wheel", onWheel, { passive: false });
    room.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("pointerup", onUp);
    room.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", onKey);
    window.addEventListener("km-mode", onMode);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(snapT);
      window.clearTimeout(overIdle);
      room.removeEventListener("wheel", onWheel);
      room.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerup", onUp);
      room.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("km-mode", onMode);
    };
  }, []);

  const doorPct = L.door >= 0 && L.centers.length > 1 ? ((L.door - L.centers[0]) / (L.centers[L.centers.length - 1] - L.centers[0])) * 100 : null;

  return (
    <section ref={roomRef} className="room fullpage" aria-label="The studio wall. Scroll or drag to walk along it.">
      <div className="stage">
        <div ref={sceneRef} className="scene">
          {/* The wall sits a little behind the art, so a turned canvas's glow never cuts into it. */}
          <div className="backdrop">
            <div className="wall" />
            <div className="floor" />
            <div className="baseboard" />
          </div>
          <div className="set">
            <div className="hang-row" ref={rowRef} style={{ gap: L.gap, width: L.rowW }}>
              {L.items.map(({ w, width, height, before }) => {
                const light = w.kind === "light";
                const i = light ? lightIndex++ : 0;
                return (
                  <Link
                    key={w.slug}
                    href={`/works/${w.slug}`}
                    className={`hang ${light ? "lightwork" : "painting"}`}
                    style={{
                      width, height, marginLeft: before || undefined, "--i": i, "--img": `url(${w.src})`,
                      ...(light ? { "--halo": `url(${glowUrl(w.slug, "halo")})`, "--wash": `url(${glowUrl(w.slug, "wash")})` } : {}),
                    } as CSSProperties}
                    aria-label={w.title}
                    draggable={false}
                  >
                    {light ? (<><span className="wash" /><span className="halo" /></>) : null}
                    <span className="drop" />
                    <span className="canvas">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={w.src} alt="" draggable={false} />
                      <span className="side side-r" />
                      <span className="side side-l" />
                    </span>
                    <span className="plaque">
                      <span className="plaque-title">{w.title}</span>
                      {w.price ? <span className="plaque-price">{w.price}</span> : null}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <span className="pull-bar" aria-hidden><span ref={pullRef} /></span>
      <div className="room-progress" aria-hidden>
        <span className="track">
          {doorPct !== null ? <span className="door" style={{ left: `${doorPct}%` }} /> : null}
          <span ref={barRef} className="dot" />
        </span>
      </div>
    </section>
  );
}
