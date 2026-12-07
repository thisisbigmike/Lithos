import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-[clamp(16px,4vw,48px)] py-16">
      <EmptyState
        icon="search"
        title="This page doesn’t exist"
        text="The link may be old or mistyped."
        action={
          <Link href="/" className="su-btn su-btn-secondary su-btn-md">
            Go home
          </Link>
        }
      />
      </main>
      <SiteFooter />
    </>
  );
}
