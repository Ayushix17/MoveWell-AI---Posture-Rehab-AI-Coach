import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Sign in | Posture & Rehab AI Coach",
  description: "Sign in to sync posture reports to the cloud.",
};

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#05080d] px-4 py-10 text-white">
      <div className="grid w-full max-w-5xl gap-6 rounded-[2rem] border border-white/10 bg-white/6 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[0.92fr_1.08fr] lg:p-6">
        <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-6">
          <p className="text-xs uppercase tracking-[0.28em] text-emerald-200">Cloud access</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Sign in to sync reports.</h1>
          <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300">
            Use a Clerk sign-in session to tie reports to your account. Guest mode still works locally, but signing in
            gives you cloud persistence and a cleaner recruiter story.
          </p>
          <div className="mt-6 grid gap-3 text-sm text-slate-300">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Cloud report syncing</div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Secure user identity</div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">Same demo, better persistence</div>
          </div>
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-4">
          <SignIn
            routing="path"
            path="/sign-in"
            signUpUrl="/sign-up"
            forceRedirectUrl="/"
            signUpForceRedirectUrl="/"
          />
        </div>
      </div>
    </main>
  );
}
