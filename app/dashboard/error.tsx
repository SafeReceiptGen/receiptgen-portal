"use client";

import { useEffect } from "react";
import { QueryErrorPanel } from "@/components/dashboard/query-error-panel";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col p-4 md:p-6">
      <QueryErrorPanel
        title="Could not load this page"
        error={error}
        fallback="Something went wrong while loading this page. Try again."
        onRetry={retry}
      />
    </div>
  );
}
