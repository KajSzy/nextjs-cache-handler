import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function CachedPanel() {
  "use cache";
  cacheLife("hours");
  cacheTag("cc-component");

  const snapshot = createSnapshot();
  return (
    <Stamp
      label="Cached component rendered at"
      testId="cached-timestamp"
      value={snapshot.createdAt}
    />
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Component-level 'use cache'"
      description="A cached Server Component rendered next to request-time content."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>CachedPanel</code> uses <code>&quot;use cache&quot;</code>,{" "}
            <code>cacheLife(&quot;hours&quot;)</code> and the tag{" "}
            <code>cc-component</code>.
          </li>
          <li>
            It sits in the same Suspense boundary as <code>connection()</code>,
            so it is read through <code>cacheHandlers.default</code> on every
            request.
          </li>
        </ul>
      </InfoCard>
      <Suspense fallback={<Loading />}>
        <div className="space-y-4">
          <RequestTime />
          <CachedPanel />
        </div>
      </Suspense>
    </ExampleLayout>
  );
}
