"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { QueryErrorPanel } from "@/components/dashboard/query-error-panel";

export function SessionUnavailable() {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <QueryErrorPanel
        className="w-full max-w-lg"
        title="We can't reach SafeReceipts right now"
        fallback="The service may be starting up. Wait a moment, then try again."
        isRetrying={isRetrying}
        onRetry={() => startRetry(() => router.refresh())}
      />
    </main>
  );
}
