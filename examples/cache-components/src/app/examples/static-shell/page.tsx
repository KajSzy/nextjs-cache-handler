import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

async function CachedPanel() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-static-shell");
  const snapshot = createSnapshot();
  return (
    <Stamp
      label="Prerendered at"
      testId="cached-timestamp"
      value={snapshot.createdAt}
    />
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Static shell (prerendered)"
      description="A fully static page: the 'use cache' output is part of the prerendered HTML."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            No request-time APIs, so the whole page is prerendered and served
            from <code>cacheHandler</code>.
          </li>
          <li>
            <code>revalidateTag(&quot;cc-static-shell&quot;, &quot;max&quot;)</code>{" "}
            regenerates the shell in the background.
          </li>
        </ul>
      </InfoCard>
      <CachedPanel />
    </ExampleLayout>
  );
}
