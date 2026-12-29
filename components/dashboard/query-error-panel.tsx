"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function queryErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function QueryErrorPanel({
  title,
  error,
  fallback,
  onRetry,
  isRetrying = false,
  compact = false,
  className,
}: {
  title: string;
  error?: unknown;
  fallback: string;
  onRetry: () => void;
  isRetrying?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const description = queryErrorMessage(error, fallback);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/5 text-center",
        compact ? "px-4 py-6" : "p-8 md:p-12",
        className,
      )}
      role="alert"
    >
      <div
        className={cn(
          "mb-4 rounded-full bg-destructive/10 text-destructive",
          compact ? "p-3" : "p-4",
        )}
      >
        <AlertCircle className={compact ? "h-5 w-5" : "h-8 w-8"} />
      </div>
      <h3 className={cn("font-semibold", compact ? "text-sm" : "text-lg")}>
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      <Button
        variant="outline"
        onClick={onRetry}
        disabled={isRetrying}
        className="mt-4 gap-2"
        size={compact ? "sm" : "default"}
      >
        <RotateCcw
          className={cn("h-4 w-4", isRetrying && "motion-safe:animate-spin")}
        />
        {isRetrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}
