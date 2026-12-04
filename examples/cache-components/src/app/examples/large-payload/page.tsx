import { createHash } from "node:crypto";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ExampleLayout } from "@/components/ExampleLayout";
import { InfoCard } from "@/components/InfoCard";
import { Loading } from "@/components/Loading";
import { RequestTime } from "@/components/RequestTime";
import { Stamp } from "@/components/Stamp";
import { createSnapshot } from "@/lib/snapshot";

const sha256 = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

async function getLargePayload() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-large-payload");

  const snapshot = createSnapshot();
  // ~1 MB of multi-byte text: forces many stream chunks and UTF-8 boundaries
  // inside chunks.
  const text = Array.from(
    { length: 20_000 },
    (_, i) => `${snapshot.nonce}:${i}:zażółć gęślą jaźń 🚀`,
  ).join("\n");
  // Raw bytes, serialized by React as a typed array.
  const bytes = crypto.getRandomValues(new Uint8Array(64 * 1024));

  return {
    ...snapshot,
    text,
    bytes,
    textHash: sha256(text),
    bytesHash: sha256(bytes),
  };
}

async function Content() {
  const data = await getLargePayload();
  return (
    <>
      <Stamp
        label="Cached payload created at"
        testId="cached-timestamp"
        value={data.createdAt}
      />
      <Stamp
        label="Text length"
        testId="text-length"
        value={String(data.text.length)}
      />
      <Stamp
        label="Text hash stored in the entry"
        testId="text-hash-stored"
        value={data.textHash}
      />
      <Stamp
        label="Text hash of the value read back"
        testId="text-hash-read"
        value={sha256(data.text)}
      />
      <Stamp
        label="Bytes hash stored in the entry"
        testId="bytes-hash-stored"
        value={data.bytesHash}
      />
      <Stamp
        label="Bytes hash of the value read back"
        testId="bytes-hash-read"
        value={sha256(data.bytes)}
      />
    </>
  );
}

export default function Page() {
  return (
    <ExampleLayout
      title="Large and binary payloads"
      description="The value stream must survive the round trip through Redis byte for byte."
    >
      <InfoCard title="How it works">
        <ul className="list-disc list-inside space-y-1">
          <li>
            The cached function returns ~1 MB of multi-byte text and 64 KB of
            random bytes, plus their SHA-256 hashes.
          </li>
          <li>
            On a cache hit the hashes are recomputed from the value read back;
            they must match the stored ones.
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
