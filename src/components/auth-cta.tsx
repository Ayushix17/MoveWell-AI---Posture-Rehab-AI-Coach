"use client";

import Link from "next/link";
import { SignInButton, UserButton, useUser } from "@clerk/nextjs";

export function AuthCta() {
  const { isLoaded, isSignedIn } = useUser();

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/dashboard"
        className="rounded-full border border-white/12 bg-white/6 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
      >
        Dashboard
      </Link>
      {!isLoaded || !isSignedIn ? (
        <>
        <Link
          href="/sign-in"
          className="rounded-full border border-white/12 bg-white/6 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          Sign in
        </Link>
        <SignInButton mode="modal">
          <button className="rounded-full bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200">
            Sync to cloud
          </button>
        </SignInButton>
        </>
      ) : (
        <>
        <div className="rounded-full border border-emerald-300/20 bg-emerald-300/8 px-3 py-2 text-sm text-emerald-100">
          Cloud sync on
        </div>
        <UserButton appearance={{ elements: { avatarBox: "h-9 w-9" } }} />
        </>
      )}
    </div>
  );
}
