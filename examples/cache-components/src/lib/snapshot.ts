export type Snapshot = {
  createdAt: string;
  nonce: string;
};

/** Values that change on every (re)generation, so a test can tell a cache hit from a fresh render. */
export function createSnapshot(): Snapshot {
  return { createdAt: new Date().toISOString(), nonce: crypto.randomUUID() };
}
