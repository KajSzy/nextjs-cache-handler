import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getItem(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(`cc-key-${id}`);
  return { id, ...createSnapshot() };
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id = "1" } = await searchParams;
  const item = await getItem(id);
  return (
    <>
      <Stamp label="Cached item id" testId="cached-id" value={item.id} />
      <Stamp
        label="Cached item created at"
        testId="cached-timestamp"
        value={item.createdAt}
      />
    </>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  return (
    <ExampleLayout
      title="Arguments as cache key"
      description="Each argument value gets its own entry and its own tag."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>getItem(id)</code> is tagged <code>cc-key-&lt;id&gt;</code>;
            try <code>?id=1</code> and <code>?id=2</code>.
          </li>
        </ul>
      </InfoCard>
      <Suspense fallback={<Loading />}>
        <div className="space-y-4">
          <RequestTime />
          <Content searchParams={searchParams} />
        </div>
      </Suspense>
    </ExampleLayout>
  );
}
