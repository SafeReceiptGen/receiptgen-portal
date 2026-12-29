"use client";

import { useMemo } from "react";
import { ListReceipt } from "@/lib/api";
import { useDataTable } from "@/hooks/use-data-table";
import { getReceiptsColumns } from "./receipts-columns";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableAdvancedToolbar } from "@/components/data-table/data-table-advanced-toolbar";
import { DataTableFilterMenu } from "@/components/data-table/data-table-filter-menu";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { Store } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/currency";
import { formatReceiptPaymentStatusLabel } from "@/lib/receipt-display-labels";

interface ReceiptsTableProps {
  data: ListReceipt[];
  pageCount: number;
  isLoading?: boolean;
  stores?: Store[];
  onRowClick: (id: string) => void;
  emptyMessage?: string;
  hideTable?: boolean;
}

export function ReceiptsTable({
  data,
  pageCount,
  isLoading,
  stores = [],
  onRowClick,
  emptyMessage,
  hideTable = false,
}: ReceiptsTableProps) {
  const columns = useMemo(
    () => getReceiptsColumns(onRowClick, stores),
    [onRowClick, stores],
  );

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    getRowId: (row) => row.id,
    enableAdvancedFilter: true, // Use advanced toolbar
  });

  const toolbar = (
    <DataTableAdvancedToolbar table={table}>
      <DataTableFilterMenu table={table} />
    </DataTableAdvancedToolbar>
  );

  if (hideTable) {
    return toolbar;
  }

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-2.5">
        {toolbar}
        <div className="space-y-3 md:hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[88px] w-full rounded-2xl" />
          ))}
        </div>
        <div className="hidden overflow-hidden rounded-md border md:block">
          <div className="flex h-10 items-center gap-4 border-b px-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="ml-auto h-4 w-16" />
          </div>
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="flex h-12 items-center gap-4 border-b px-3 last:border-b-0"
            >
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="ml-auto h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2.5">
      {toolbar}
      <div className="space-y-3 md:hidden">
        {data.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {emptyMessage ?? "No results."}
          </p>
        ) : (
          data.map((receipt) => {
            const paymentStatus = receipt.paymentStatus ?? "paid_in_full";
            return (
              <button
                key={receipt.id}
                type="button"
                onClick={() => onRowClick(receipt.id)}
                className="flex min-h-11 w-full flex-col gap-2 rounded-2xl border bg-card px-4 py-3 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">
                    {receipt.receiptNumber}
                  </p>
                  <p className="shrink-0 tabular-nums font-medium">
                    {formatCurrency(Number(receipt.total), receipt.currency)}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm text-muted-foreground">
                    {receipt.customer?.name?.trim() || "Walk-in customer"}
                  </p>
                  <Badge
                    variant={
                      paymentStatus === "paid_in_full"
                        ? "default"
                        : paymentStatus === "partially_paid"
                          ? "secondary"
                          : "destructive"
                    }
                  >
                    {formatReceiptPaymentStatusLabel(paymentStatus)}
                  </Badge>
                </div>
              </button>
            );
          })
        )}
        <DataTablePagination table={table} />
      </div>
      <div className="hidden md:block">
        <DataTable table={table} emptyMessage={emptyMessage} />
      </div>
    </div>
  );
}
