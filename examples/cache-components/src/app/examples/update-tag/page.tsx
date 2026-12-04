import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";
import { refreshData } from "./actions";

async function getData() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-update-tag");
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
      title="updateTag in a Server Action"
      description="Read-your-own-writes: the action response already contains fresh data."
      actions={
        <form action={refreshData}>
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md"
          >
            updateTag(&quot;cc-update-tag&quot;)
          </button>
        </form>
      }
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>getData()</code> is tagged <code>cc-update-tag</code>.
          </li>
          <li>
            The Server Action calls <code>updateTag</code>, which expires the
            tag immediately, so the re-rendered page shows a new value.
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
