import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { retailerQueryOptions } from "@/lib/queries/retailer";
import { storesQueryOptions } from "@/lib/queries/stores";
import { ReceiptCreatePageClient } from "./receipt-create-page-client";

export const metadata = {
  title: "Create Receipt",
  description: "Issue a new digital receipt.",
};

export default async function NewReceiptPage() {
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.prefetchQuery(storesQueryOptions),
    queryClient.prefetchQuery(retailerQueryOptions),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ReceiptCreatePageClient initialDate={new Date().toISOString()} />
    </HydrationBoundary>
  );
}
