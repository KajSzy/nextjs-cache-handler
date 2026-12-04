import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";

export default function Home() {
  return (
    <ExampleLayout
      title="Cache Components examples"
      description="'use cache' entries stored in Redis through cacheHandlers, static shells stored through cacheHandler."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            <code>cacheHandlers.default</code> and{" "}
            <code>cacheHandlers.remote</code> store &quot;use cache&quot;
            entries in Redis.
          </li>
          <li>
            <code>cacheHandler</code> stores prerendered static shells and
            route handler responses.
          </li>
          <li>
            Pages render a request timestamp (always fresh) next to a cached
            timestamp (only changes when the entry is regenerated).
          </li>
        </ul>
      </InfoCard>
    </ExampleLayout>
  );
}
