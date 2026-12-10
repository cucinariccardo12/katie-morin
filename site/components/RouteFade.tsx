"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Clears the leaving fade once the next page is on screen. */
export default function RouteFade() {
  const path = usePathname();
  useEffect(() => {
    document.documentElement.classList.remove("leaving");
    window.scrollTo(0, 0);
  }, [path]);
  return null;
}
