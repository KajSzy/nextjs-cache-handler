import { connection } from "next/server";
import { Stamp } from "./Stamp";

/**
 * Opts the surrounding Suspense boundary into request-time rendering, so any
 * "use cache" entry rendered next to it is read through the cache handler on
 * every request instead of being baked into the static shell.
 */
export async function RequestTime() {
  await connection();
  return (
    <Stamp
      label="Rendered at (changes on every request)"
      testId="request-timestamp"
      value={new Date().toISOString()}
    />
  );
}
