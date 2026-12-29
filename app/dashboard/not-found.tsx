import { Button } from "@/components/ui/button";
import { FileQuestion, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-12 flex max-w-2xl flex-1 flex-col items-center justify-center p-12">
      <div className="relative mb-6">
        <div className="rounded-3xl border border-border/50 bg-muted/50 p-6 text-muted-foreground shadow-sm">
          <FileQuestion className="h-12 w-12 opacity-50" />
        </div>
      </div>

      <h1 className="mb-3 text-2xl font-bold tracking-tight">Page not found</h1>

      <p className="mb-8 max-w-md text-center text-muted-foreground">
        This dashboard page doesn&apos;t exist or you don&apos;t have access to
        it.
      </p>

      <Button asChild variant="default" className="min-h-11 gap-2">
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  );
}
