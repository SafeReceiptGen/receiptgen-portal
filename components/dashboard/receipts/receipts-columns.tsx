"use client";

import { ListReceipt, Store as StoreType } from "@/lib/api";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Store as StoreIcon, Calendar, Tag, Wallet } from "lucide-react";
import {
  formatReceiptPaymentStatusLabel,
  formatReceiptStatusLabel,
} from "@/lib/receipt-display-labels";

export const getReceiptsColumns = (
  onRowClick: (id: string) => void,
  stores: StoreType[],
): ColumnDef<ListReceipt>[] => [
  {
    id: "receiptNumber",
    accessorKey: "receiptNumber",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Receipt Number"
        label="Receipt Number"
      />
    ),
    cell: ({ row }) => {
      const id = row.original.id;
      return (
        <Button
          variant="link"
          className="h-auto p-0 font-medium"
          onClick={() => onRowClick(id)}
        >
          {row.getValue("receiptNumber")}
        </Button>
      );
    },
    enableColumnFilter: false,
    enableSorting: false,
  },
  {
    id: "date",
    accessorKey: "date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Date" label="Date" />
    ),
    cell: ({ row }) => {
      return (
        <span className="text-muted-foreground">
          {format(new Date(row.getValue("date")), "MMM d, yyyy HH:mm")}
        </span>
      );
    },
    meta: {
      label: "Date",
      variant: "dateRange",
      icon: Calendar,
    },
    enableColumnFilter: true,
    enableSorting: false,
  },
  {
    id: "customer",
    accessorFn: (row) => row.customer?.name ?? "",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Customer"
        label="Customer"
      />
    ),
    cell: ({ row }) => {
      const c = row.original.customer;
      if (!c?.name && !c?.phone) {
        return <span className="text-muted-foreground">—</span>;
      }
      return (
        <div className="leading-tight">
          <div className="font-medium">{c?.name ?? "—"}</div>
          {c?.phone ? (
            <div className="text-xs text-muted-foreground">{c.phone}</div>
          ) : null}
        </div>
      );
    },
    meta: {
      label: "Customer",
      variant: "text",
    },
    enableColumnFilter: false,
    enableSorting: false,
  },
  {
    id: "storeId",
    accessorFn: (row) => row.store.id,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Store" label="Store" />
    ),
    cell: ({ row }) => <div>{row.original.store.name}</div>,
    meta: {
      label: "Store",
      variant: "select",
      icon: StoreIcon,
      options: stores.map((store) => ({
        label: store.name,
        value: store.id,
      })),
    },
    enableColumnFilter: true,
    enableSorting: false,
  },
  {
    id: "total",
    accessorKey: "total",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Total Amount"
        label="Total Amount"
      />
    ),
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("total"));
      const currency = row.original.currency;
      const balanceDue = parseFloat(row.original.balanceDue ?? "0");

      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency,
      }).format(amount);

      return (
        <div className="leading-tight">
          <div className="font-medium">{formatted}</div>
          {balanceDue > 0 ? (
            <div className="text-xs text-amber-700">
              Due{" "}
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency,
              }).format(balanceDue)}
            </div>
          ) : null}
        </div>
      );
    },
    meta: {
      label: "Amount",
      variant: "number",
    },
    enableColumnFilter: false,
    enableSorting: false,
  },
  {
    id: "paymentStatus",
    accessorKey: "paymentStatus",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Payment"
        label="Payment"
      />
    ),
    cell: ({ row }) => {
      const paymentStatus = row.original.paymentStatus ?? "paid_in_full";
      return (
        <Badge
          variant={
            paymentStatus === "paid_in_full"
              ? "default"
              : paymentStatus === "partially_paid"
                ? "secondary"
                : "destructive"
          }
          className="capitalize"
        >
          {formatReceiptPaymentStatusLabel(paymentStatus)}
        </Badge>
      );
    },
    meta: {
      label: "Payment",
      variant: "select",
      icon: Wallet,
      options: [
        { label: "Outstanding", value: "outstanding" },
        { label: "Paid in Full", value: "paid_in_full" },
        { label: "Partially Paid", value: "partially_paid" },
        { label: "Unpaid", value: "unpaid" },
      ],
    },
    enableColumnFilter: true,
    enableSorting: false,
  },
  {
    id: "status",
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" label="Status" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      return (
        <Badge
          variant={
            status === "voided"
              ? "destructive"
              : status === "return_requested"
                ? "secondary"
                : status === "adjustment"
                  ? "secondary"
                : status === "return_completed" || status === "returned"
                  ? "outline"
                  : "default"
          }
        >
          {formatReceiptStatusLabel(status)}
        </Badge>
      );
    },
    meta: {
      label: "Status",
      variant: "select",
      icon: Tag,
      options: [
        { label: "Active", value: "issued" },
        { label: "Return requested", value: "return_requested" },
        { label: "Completed — return processed", value: "return_completed" },
        { label: "Adjustment receipt", value: "adjustment" },
        { label: "Voided", value: "voided" },
      ],
    },
    enableColumnFilter: true,
    enableSorting: false,
  },
];
