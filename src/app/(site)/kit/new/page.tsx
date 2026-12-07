import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { KitWizard } from "@/components/kit/kit-wizard";

export const metadata = { title: "Start a takeover kit" };

export default function NewKitPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-[880px] items-center gap-3 px-[clamp(16px,4vw,48px)] pt-12">
          <Icon name="loader-circle" className="ck-spin" />
          <p className="body m-0 text-muted">Loading your kit…</p>
        </div>
      }
    >
      <KitWizard />
    </Suspense>
  );
}
