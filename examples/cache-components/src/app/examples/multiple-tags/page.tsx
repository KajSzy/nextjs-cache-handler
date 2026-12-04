import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function getMultiTagged() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-multi-a", "cc-multi-b");
  return createSnapshot();
}

async function getUnrelated() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-multi-unrelated");
  return createSnapshot();
}

async function Content() {
  const [multi, unrelated] = await Promise.all([
    getMultiTagged(),
    getUnrelated(),
  ]);
  return (
    <>
      <Stamp
        label="Tagged cc-multi-a + cc-multi-b"
        testId="cached-timestamp-multi"
        value={multi.createdAt}
      />
      <Stamp
        label="Tagged cc-multi-unrelated"
        testId="cached-timestamp-unrelated"
        value={unrelated.createdAt}
      />
    </>
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Multiple tags per entry"
      description="Any of an entry's tags invalidates it; other entries are untouched."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            One entry carries <code>cc-multi-a</code> and{" "}
            <code>cc-multi-b</code>, another carries{" "}
            <code>cc-multi-unrelated</code>.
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
