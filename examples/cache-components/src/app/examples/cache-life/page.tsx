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
  // Custom profile from next.config.ts: { stale: 1, revalidate: 3, expire: 120 }
  cacheLife("short");
  cacheTag("cc-cache-life");
  return createSnapshot();
}

async function Content() {
  const data = await getData();
  return (
    <Stamp
      label="Cached result created at"
      testId="cached-timestamp"
      value={data.createdAt}
    />
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Custom cacheLife profile"
      description="Time-based revalidation with a short custom profile."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            The <code>short</code> profile revalidates after 3 seconds and
            expires after 120 seconds.
          </li>
          <li>
            The Redis key gets a TTL derived from <code>expire</code>.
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
