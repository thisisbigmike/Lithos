import { Suspense } from "react";
import { AccountSkeleton } from "@/components/account-view";
import { Dashboard } from "@/components/dashboard/dashboard";

export const metadata = { title: "Dashboard" };

// The signed-in home, in its own app shell (sidebar and top bar) instead of the
// site's nav and footer.
export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1200px] p-6">
          <AccountSkeleton />
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
