"use client";

import Link from "next/link";
import { AuthCta } from "@/components/auth-cta";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/#demo", label: "Demo" },
  { href: "/report/latest", label: "Report" },
];

export function SiteNav() {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-white/6 px-4 py-4 shadow-[0_20px_60px_rgba(0,0,0,0.24)] backdrop-blur-xl sm:px-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/"
            className="inline-flex w-fit rounded-full border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/15"
          >
            Posture & Rehab AI Coach
          </Link>
          <p className="text-sm text-slate-300">
            Recruiter demo build
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full border border-white/10 bg-slate-950/30 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-950/55"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <AuthCta />
        </div>
      </div>
    </div>
  );
}
