"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, UserRound } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { customersApi, type CustomerLoyaltyActivity } from "@/lib/api";
import { customerDetailQueryOptions } from "@/lib/queries/customers";
import { formatCurrency } from "@/lib/currency";
import {
  formatLoyaltyPoints,
  formatNextReward,
} from "@/lib/receipt-card-model";
import { CustomerFormDialog } from "@/components/dashboard/customers/customer-form-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorPanel } from "@/components/dashboard/query-error-panel";

export function CustomerDetailClient({ customerId }: { customerId: string }) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const { data: customer, isPending, isError, error, isFetching, refetch } =
    useQuery(customerDetailQueryOptions(customerId));

  const updateCustomer = useMutation({
    mutationFn: (values: { name: string; phone: string }) =>
      customersApi.update(customerId, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      setEditOpen(false);
      toast.success("Customer updated");
    },
    onError: (error) => {
      toast.error(error.message || "Could not update customer");
    },
  });

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-8 pt-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-48 w-full rounded-3xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-5xl flex-1 p-8 pt-6">
        <QueryErrorPanel
          title="Could not load customer"
          error={error}
          fallback="Could not load this customer. Try again."
          onRetry={() => {
            void refetch();
          }}
        />
      </div>
    );
  }

  if (!isPending && !isFetching && !customer) {
    notFound();
  }

  if (!customer) return null;

  const loyalty = customer.loyalty;
  const hasNextReward =
    loyalty.rewardThreshold != null && loyalty.rewardAmount != null;

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-8 pt-6 animate-in fade-in duration-500">
      <div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-3 mb-2 text-muted-foreground hover:text-foreground"
        >
          <Link href="/dashboard/customers">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Customers
          </Link>
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                {customer.name?.trim() || "Unnamed customer"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {customer.phone || "No phone on file"}
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            Edit customer
          </Button>
        </div>
      </div>

      <section className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 dark:border-white/10 dark:bg-white/5">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Loyalty summary
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <LoyaltyStat
            label="Current balance"
            value={formatLoyaltyPoints(loyalty.pointsBalance)}
          />
          <LoyaltyStat
            label="Lifetime earned"
            value={formatLoyaltyPoints(loyalty.lifetimePointsEarned)}
          />
          <LoyaltyStat
            label="Lifetime redeemed"
            value={formatLoyaltyPoints(loyalty.lifetimePointsRedeemed)}
          />
        </div>
        {hasNextReward ? (
          <div className="border-t border-slate-200 pt-4 dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Next reward
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {formatNextReward(
                loyalty.rewardThreshold!,
                loyalty.rewardAmount!,
              )}
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-white/70">
              {loyalty.pointsToGo === 0
                ? "Reward reached"
                : `${loyalty.pointsToGo} ${loyalty.pointsToGo === 1 ? "point" : "points"} to go`}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Loyalty rewards are not enabled for this store group.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Recent receipts
        </h3>
        {customer.receipts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No receipts on this customer yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-white/10 dark:border-white/10">
            {customer.receipts.slice(0, 8).map((receipt) => (
              <li key={receipt.id}>
                <Link
                  href={`/dashboard/receipts?receiptId=${receipt.id}`}
                  className="flex min-h-11 items-center justify-between px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{receipt.receiptNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(receipt.date).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums font-medium">
                    {formatCurrency(Number(receipt.total), receipt.currency)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Loyalty activity
        </h3>
        {(customer.loyaltyActivity ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No loyalty activity yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-white/10 dark:border-white/10">
            {(customer.loyaltyActivity ?? []).map((activity) => (
              <li
                key={activity.id}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {loyaltyActivityLabel(activity.type)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatActivityDate(activity.createdAt)}
                    {activity.receiptNumber
                      ? ` · ${activity.receiptNumber}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`tabular-nums font-semibold ${loyaltyActivityTone(activity.type)}`}
                  >
                    {formatActivityPoints(activity.type, activity.points)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Balance {formatLoyaltyPoints(activity.balanceAfter)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit customer"
        description="Update the name and phone saved for this customer."
        submitLabel="Save changes"
        initialName={customer.name ?? ""}
        initialPhone={customer.phone ?? ""}
        isPending={updateCustomer.isPending}
        onSubmit={(values) => updateCustomer.mutate(values)}
      />
    </div>
  );
}

function loyaltyActivityLabel(type: CustomerLoyaltyActivity["type"]): string {
  switch (type) {
    case "earn":
      return "Earned";
    case "redeem":
      return "Redeemed";
    case "adjust":
      return "Adjusted";
    case "reversal":
      return "Reversed";
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

function formatActivityPoints(
  type: CustomerLoyaltyActivity["type"],
  points: number,
): string {
  switch (type) {
    case "earn":
      return `+${points}`;
    case "redeem":
      return `−${points}`;
    case "adjust":
      return points > 0 ? `+${points}` : String(points);
    case "reversal":
      return `−${points}`;
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

function loyaltyActivityTone(type: CustomerLoyaltyActivity["type"]): string {
  switch (type) {
    case "earn":
      return "text-emerald-700 dark:text-emerald-400";
    case "redeem":
      return "text-amber-800 dark:text-amber-300";
    case "adjust":
      return "text-slate-700 dark:text-white";
    case "reversal":
      return "text-rose-700 dark:text-rose-300";
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

function formatActivityDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function LoyaltyStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}
