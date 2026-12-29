"use client";

import { usePathname } from "next/navigation";

export function dashboardPageTitle(pathname: string) {
  if (
    pathname === "/dashboard/receipts/new" ||
    pathname.startsWith("/dashboard/receipts/new/")
  ) {
    return "Create Receipt";
  }
  if (pathname.startsWith("/dashboard/receipts")) return "Receipts";
  if (pathname.startsWith("/dashboard/returns")) return "Returns";
  if (pathname === "/dashboard/stores" || pathname === "/dashboard/stores/new") {
    return "Stores";
  }
  if (pathname.startsWith("/dashboard/stores/")) return "Store";
  if (pathname === "/dashboard/customers") return "Customers";
  if (pathname.startsWith("/dashboard/customers/")) return "Customer";
  if (pathname.startsWith("/dashboard/reports")) return "Reports";
  return "Dashboard";
}

export function DashboardHeaderTitle() {
  const pathname = usePathname();
  return (
    <p className="truncate text-base font-medium">
      {dashboardPageTitle(pathname)}
    </p>
  );
}
