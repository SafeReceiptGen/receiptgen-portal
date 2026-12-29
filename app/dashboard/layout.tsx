import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardReceiptIssuer } from "@/components/dashboard/dashboard-receipt-issuer";
import { SessionUnavailable } from "@/components/dashboard/session-unavailable";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getFreshServerSession } from "@/lib/get-server-session";

async function layout({ children }: { children: React.ReactNode }) {
  const result = await getFreshServerSession();

  if (result.status === "unavailable") {
    return <SessionUnavailable />;
  }

  if (result.status === "signed-out") {
    redirect("/login");
  }

  const { session } = result;

  if (!session.user.retailerId) {
    redirect("/onboarding");
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <DashboardReceiptIssuer>
        <AppSidebar variant="inset" session={session} />
        <SidebarInset>
          <SiteHeader />
          {children}
        </SidebarInset>
      </DashboardReceiptIssuer>
    </SidebarProvider>
  );
}

export default layout;
