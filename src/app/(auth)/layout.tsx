"use client";

import { type ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-neutral-50 dark:bg-neutral-950">
      {/* Left: Brand panel (desktop) */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] flex-col justify-between bg-neutral-900 p-10 text-white relative overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
          backgroundSize: '32px 32px',
        }} />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold">
              Q
            </div>
            <span className="text-xl font-semibold tracking-tight">Quantara</span>
          </div>

          <div className="max-w-md">
            <h2 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              From business questions to evidence-backed decisions.
            </h2>
            <p className="mt-6 text-base text-neutral-400 leading-relaxed">
              Quantara is a premium AI Business Intelligence platform that transforms how organizations understand their performance, detect anomalies, and make data-driven decisions.
            </p>
          </div>
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 text-sm text-neutral-500">
            <span>Trusted by leading enterprises</span>
            <span className="text-neutral-700">·</span>
            <span>SOC 2 Type II</span>
            <span className="text-neutral-700">·</span>
            <span>GDPR Compliant</span>
          </div>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-[400px]">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              Q
            </div>
            <span className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Quantara
            </span>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
