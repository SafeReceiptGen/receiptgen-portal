"use client";

import type { ReactNode } from "react";
import ReceiptFormScreen from "@/components/form/form-screen";

export function DashboardReceiptIssuer({ children }: { children: ReactNode }) {
  return (
    <ReceiptFormScreen
      isAuthenticated
      layoutId="dashboard-cta-card"
      showTrigger={false}
    >
      {children}
    </ReceiptFormScreen>
  );
}
