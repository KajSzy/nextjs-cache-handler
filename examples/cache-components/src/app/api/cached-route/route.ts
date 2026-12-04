import { cacheLife, cacheTag } from "next/cache";
import { createSnapshot } from "@/lib/snapshot";

async function getData() {
  "use cache";
  cacheLife("max");
  cacheTag("cc-route");
  return createSnapshot();
}

export async function GET() {
  return Response.json(await getData());
}
