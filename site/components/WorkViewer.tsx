"use client";

import { useState, type CSSProperties } from "react";

export type View = { src: string; alt: string; art?: boolean };

/** One image at a time; the others wait as thumbnails in a column on its left. Clicking one swaps it in place. */
export default function WorkViewer({ views, light, halo }: { views: View[]; light: boolean; halo: string }) {
  const [i, setI] = useState(0);
  const v = views[i] ?? views[0];
  return (
    <div className="viewer">
      {views.length > 1 ? (
        <div className="thumbs" role="tablist" aria-label="Views of this work">
          {views.map((t, k) => (
            <button key={t.src} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)} className={`thumb ${k === i ? "on" : ""}`} aria-label={t.alt}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.src} alt="" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="viewer-main">
        <div key={v.src} className={`viewer-frame ${light && v.art ? "glowframe" : ""} ${v.art ? "is-art" : "is-room"}`} style={{ "--halo": `url(${halo})` } as CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={v.src} alt={v.alt} />
        </div>
      </div>
    </div>
  );
}
