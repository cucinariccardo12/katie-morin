"use client";

import { useEffect } from "react";
import { setMode } from "@/lib/mode";

/** The commission page reads best with the room lit, even when arriving from the dark wall. */
export default function LightsOn() {
  useEffect(() => {
    setMode("light", false);
  }, []);

  return null;
}
