import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { PackView } from "@/components/kit/pack-view";

export const metadata = { title: "Submission pack" };

const CONTAINER = "mx-auto box-border flex max-w-[960px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-8";

export default function PackPage(props: PageProps<"/kit/[id]/pack">) {
  return (
    <div className={CONTAINER}>
      <Suspense
        fallback={
          <p className="body m-0 flex items-center gap-3 text-muted">
            <Icon name="loader-circle" className="ck-spin" />
            Loading your pack…
          </p>
        }
      >
        <PackRoute params={props.params} />
      </Suspense>
    </div>
  );
}

async function PackRoute({ params }: { params: PageProps<"/kit/[id]/pack">["params"] }) {
  const { id } = await params;
  return <PackView id={id} />;
}
