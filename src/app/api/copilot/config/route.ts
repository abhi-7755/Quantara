/**
 * Copilot Config API
 *
 * Returns the current LLM configuration status.
 * Safe to call from client - does not expose secrets.
 */

import { NextResponse } from "next/server";
import { isProviderConfigured, getProviderType, getProvider } from "@/services/llm";

export async function GET() {
  const providerType = getProviderType();
  const configured = isProviderConfigured();

  return NextResponse.json({
    configured,
    provider: providerType !== "none" ? providerType : "none",
    providerName: configured ? getProvider()?.getProviderName() : null,
  });
}
