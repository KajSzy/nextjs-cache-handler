import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getData() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-function");
  return createSnapshot();
}

async function Content() {
  const data = await getData();
  return (
    <Stamp
      label="Cached function result created at"
      testId="cached-timestamp"
      value={data.createdAt}
    />
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Function-level 'use cache' + cacheTag"
      description="A cached data function invalidated with revalidateTag."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>getData()</code> uses <code>cacheLife(&quot;max&quot;)</code>{" "}
            and the tag <code>cc-function</code>.
          </li>
          <li>
            <code>revalidateTag(&quot;cc-function&quot;, &quot;max&quot;)</code>{" "}
            marks it stale (served once more while regenerating),{" "}
            <code>revalidateTag(&quot;cc-function&quot;, {"{ expire: 0 }"})</code>{" "}
            expires it immediately.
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
