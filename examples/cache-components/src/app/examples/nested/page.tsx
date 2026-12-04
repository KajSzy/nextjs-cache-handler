import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getInner() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-nested-inner");
  return createSnapshot();
}

async function getOuter() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-nested-outer");
  const inner = await getInner();
  return { outer: createSnapshot(), inner };
}

async function Content() {
  const { outer, inner } = await getOuter();
  return (
    <>
      <Stamp
        label="Outer entry created at"
        testId="cached-timestamp-outer"
        value={outer.createdAt}
      />
      <Stamp
        label="Inner entry created at (as seen by the outer entry)"
        testId="cached-timestamp-inner"
        value={inner.createdAt}
      />
    </>
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Nested 'use cache'"
      description="An inner entry's tags propagate to the outer entry that calls it."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>getOuter()</code> (tag <code>cc-nested-outer</code>) calls{" "}
            <code>getInner()</code> (tag <code>cc-nested-inner</code>).
          </li>
          <li>
            Revalidating the inner tag also invalidates the outer entry;
            revalidating the outer tag reuses the cached inner entry.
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
