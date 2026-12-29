"use client";

import { useQuery } from "@tanstack/react-query";
import { receiptsListQueryOptions } from "@/lib/queries/receipts";
import { storesQueryOptions } from "@/lib/queries/stores";
import { useQueryState, parseAsString, parseAsInteger } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReceiptsTable } from "./receipts-table";
import { ReceiptDetailsSheet } from "./receipt-details-sheet";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { QueryErrorPanel } from "@/components/dashboard/query-error-panel";
import { ReceiptFormTrigger } from "@/components/form/receipt-form-trigger";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyTitle,
} from "@/components/ui/empty";
import { getFiltersStateParser } from "@/lib/parsers";

export function ReceiptsDashboardClient() {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [perPage] = useQueryState("perPage", parseAsInteger.withDefault(10));
  const [searchParam, setSearchParam] = useQueryState("search", parseAsString);

  const [receiptId, setReceiptId] = useQueryState("receiptId", parseAsString);
  const [filters, setFilters] = useQueryState(
    "filters",
    getFiltersStateParser().withDefault([]),
  );

  const urlSearch = searchParam ?? "";
  const [draft, setDraft] = useState(urlSearch);
  const [syncedSearch, setSyncedSearch] = useState(urlSearch);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (urlSearch !== syncedSearch) {
    setSyncedSearch(urlSearch);
    setDraft(urlSearch);
  }

  useEffect(
    () => () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    },
    [],
  );

  const commitSearchToUrl = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      void setSearchParam(trimmed.length ? trimmed : null);
      void setPage(1);
    },
    [setSearchParam, setPage],
  );

  const scheduleCommitSearch = useCallback(
    (value: string) => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        commitSearchToUrl(value);
      }, 300);
    },
    [commitSearchToUrl],
  );

  // Parse filters from the URL to pass to the API
  const parsedFilters = useMemo(() => {
    const apiParams: Record<string, string> = {};

    filters.forEach((f) => {
      // Handle Date Ranges
      if (f.id === "date" && Array.isArray(f.value) && f.value.length === 2) {
        apiParams.from = new Date(Number(f.value[0])).toISOString();
        apiParams.to = new Date(Number(f.value[1])).toISOString();
      }
      // Outstanding balances shortcut
      else if (f.id === "paymentStatus" && f.value === "outstanding") {
        apiParams.outstanding = "true";
      }
      // Ignore leftover receipt-number filters; page search is the only text search.
      else if (f.id === "receiptNumber") {
        return;
      }
      // Handle Selects / Direct Matches (Store, Status, Payment Method)
      else if (f.id && f.value != null) {
        apiParams[f.id] = Array.isArray(f.value)
          ? f.value.join(",")
          : String(f.value);
      }
    });
    return apiParams;
  }, [filters]);

  const listParams = useMemo(() => {
    const effectiveSearch = searchParam?.trim() || undefined;
    return {
      page,
      limit: perPage,
      ...parsedFilters,
      ...(effectiveSearch ? { search: effectiveSearch } : {}),
    };
  }, [parsedFilters, page, perPage, searchParam]);

  const { data: stores } = useQuery(storesQueryOptions);

  const { data, isLoading, isError, error, refetch } = useQuery(
    receiptsListQueryOptions(listParams),
  );

  const hasSearch = Boolean(listParams.search);
  const hasFilters = Object.keys(parsedFilters).length > 0;
  const hasActiveQuery = hasSearch || hasFilters;
  const hasNoRows = !isLoading && (data?.data?.length ?? 0) === 0;

  const showNoMatching = !isError && hasNoRows && hasActiveQuery;

  const showEmptyReceipts = !isError && hasNoRows && !hasActiveQuery;

  const noMatchDescription = hasSearch
    ? `No receipts match “${listParams.search}”.`
    : "No receipts match the current filters.";

  const clearFilters = () => {
    setDraft("");
    void setSearchParam(null);
    void setFilters(null);
    void setPage(1);
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Receipts</h1>
      </div>

      <Card className="border-none shadow-none">
        <CardHeader>
          <CardTitle>All Receipts</CardTitle>
          <CardDescription>
            Manage and view all receipts issued across your stores.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative mb-4 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              className="pl-9"
              placeholder="Search by receipt, customer, phone, or item…"
              value={draft}
              onChange={(e) => {
                const v = e.target.value;
                setDraft(v);
                scheduleCommitSearch(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (debounceTimerRef.current) {
                    clearTimeout(debounceTimerRef.current);
                    debounceTimerRef.current = null;
                  }
                  commitSearchToUrl(draft);
                }
              }}
              aria-label="Search receipts"
            />
          </div>
          {isError ? (
            <QueryErrorPanel
              title="Could not load receipts"
              error={error}
              fallback="Could not load receipts. Try again."
              onRetry={() => {
                void refetch();
              }}
            />
          ) : showEmptyReceipts ? (
            <Empty className="min-h-[280px] rounded-2xl border-2 border-dashed bg-muted/10">
              <EmptyContent>
                <EmptyTitle>No receipts yet</EmptyTitle>
                <EmptyDescription>
                  Issue a receipt and it will appear here.
                </EmptyDescription>
                <div className="mt-4">
                  <ReceiptFormTrigger />
                </div>
              </EmptyContent>
            </Empty>
          ) : showNoMatching ? (
            <>
              <ReceiptsTable
                data={[]}
                pageCount={data?.meta?.totalPages ?? 1}
                isLoading={false}
                stores={stores}
                onRowClick={(id: string) => setReceiptId(id)}
                hideTable
              />
              <Empty className="min-h-[280px] rounded-2xl border-2 border-dashed bg-muted/10">
                <EmptyContent>
                  <EmptyTitle>No matching receipts</EmptyTitle>
                  <EmptyDescription>{noMatchDescription}</EmptyDescription>
                  <div className="mt-4">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                </EmptyContent>
              </Empty>
            </>
          ) : (
            <ReceiptsTable
              data={data?.data ?? []}
              pageCount={data?.meta?.totalPages ?? 1}
              isLoading={isLoading}
              stores={stores}
              onRowClick={(id: string) => setReceiptId(id)}
            />
          )}
        </CardContent>
      </Card>

      <ReceiptDetailsSheet
        receiptId={receiptId}
        onOpenChange={(open: boolean) => {
          if (!open) setReceiptId(null);
        }}
        onOpenReceipt={setReceiptId}
      />
    </div>
  );
}
