"use client";

import ReceiptFormScreen from "@/components/form/form-screen";

export function ReceiptCreatePageClient({
  initialDate,
}: {
  initialDate: string;
}) {
  return (
    <ReceiptFormScreen
      isAuthenticated
      layoutId="dashboard-receipt-page"
      showTrigger={false}
      presentation="page"
      initialDate={initialDate}
    />
  );
}
