import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getData() {
  "use cache: remote";
  cacheLife("max");
  cacheTag("cc-remote");
  return createSnapshot();
}

async function Content() {
  const data = await getData();
  return (
    <Stamp
      label="Remote cached result created at"
      testId="cached-timestamp"
      value={data.createdAt}
    />
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="'use cache: remote'"
      description="Entries handled by cacheHandlers.remote."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>&quot;use cache: remote&quot;</code> routes the entry to the{" "}
            <code>remote</code> handler, which uses its own key prefix.
          </li>
        </ul>
      </InfoCard>
      <Suspense fallback={<Loading />}>
        <div className="space-y-4">
          <RequestTime />
          <Content />
        </div>
      </Suspense>
    </ExampleLayout>
  );
}
