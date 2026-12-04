import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getData(slug: string) {
  "use cache";
  cacheLife("max");
  // No explicit tag: only the route's implicit (soft) tags can invalidate it.
  return { slug, ...createSnapshot() };
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getData(slug);
  return (
    <Stamp
      label={`Cached result for "${data.slug}" created at`}
      testId="cached-timestamp"
      value={data.createdAt}
    />
  );
}

export function generateStaticParams() {
  return [{ slug: "a" }, { slug: "b" }];
}

export default function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <ExampleLayout
      title="revalidatePath and soft tags"
      description="Entries without explicit tags are invalidated through the route's implicit tags."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>revalidatePath(&quot;/examples/paths/a&quot;)</code>{" "}
            invalidates only <code>/a</code>.
          </li>
          <li>
            <code>
              revalidatePath(&quot;/examples/paths&quot;, &quot;layout&quot;)
            </code>{" "}
            invalidates every page below it.
          </li>
        </ul>
      </InfoCard>
      <Suspense fallback={<Loading />}>
        <div className="space-y-4">
          <RequestTime />
          <Content params={params} />
        </div>
      </Suspense>
    </ExampleLayout>
  );
}
