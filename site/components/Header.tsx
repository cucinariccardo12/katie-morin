"use client";

import Link from "next/link";
import LightSwitch from "./LightSwitch";
import { site } from "@/lib/site";

export default function Header() {
  return (
    <header className="site-header fixed inset-x-0 top-0 z-40">
      <div className="flex h-16 items-center justify-between px-[clamp(16px,3vw,40px)]">
        <Link href="/" className="font-serif text-2xl leading-none tracking-tight">
          {site.name}
        </Link>
        <nav className="flex items-center gap-6 text-[13px]">
          <LightSwitch />
        </nav>
      </div>
    </header>
  );
}
