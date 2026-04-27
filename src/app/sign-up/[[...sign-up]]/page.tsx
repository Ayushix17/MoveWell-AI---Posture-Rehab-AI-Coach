import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Sign up | Posture & Rehab AI Coach",
  description: "Create an account to sync posture reports to the cloud.",
};

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#05080d] px-4 py-10 text-white">
      <div className="grid w-full max-w-5xl gap-6 rounded-[2rem] border border-white/10 bg-white/6 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[0.92fr_1.08fr] lg:p-6">
        <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-6">
          <p className="text-xs uppercase tracking-[0.28em] text-emerald-200">Create account</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Create a cloud-backed demo profile.</h1>
          <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300">
            Keep your report history, trend charts, and share links tied to one account. It is a lightweight sign-up
            flow designed for portfolio demos and quick recruiter walkthroughs.
          </p>
          <div className="mt-6 grid gap-3 text-sm text-slate-300">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Cloud report syncing</div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Per-user storage namespace</div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Guest mode still available</div>
          </div>
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-4">
          <SignUp
            routing="path"
            path="/sign-up"
            signInUrl="/sign-in"
            forceRedirectUrl="/"
            signInForceRedirectUrl="/"
          />
        </div>
      </div>
    </main>
  );
}
