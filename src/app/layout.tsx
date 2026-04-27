import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Posture & Rehab AI Coach",
  description: "A browser-based computer vision coach for posture correction and physiotherapy guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className="h-full">
        <body className="min-h-full bg-slate-950 text-white antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
