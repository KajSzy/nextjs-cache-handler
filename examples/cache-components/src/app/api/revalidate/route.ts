import { revalidatePath, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";

type Body = {
  tag?: string;
  /** cacheLife profile name, e.g. "max" (default) */
  profile?: string;
  /** When set, calls revalidateTag(tag, { expire }) instead of a profile */
  expire?: number;
  path?: string;
  type?: "page" | "layout";
};

export async function POST(request: NextRequest) {
  const { tag, profile = "max", expire, path, type }: Body =
    await request.json();

  if (tag) {
    revalidateTag(tag, expire === undefined ? profile : { expire });
    return new Response(`Revalidated tag ${tag}`);
  }

  if (path) {
    revalidatePath(path, type);
    return new Response(`Revalidated path ${path}`);
  }

  return new Response("Either 'tag' or 'path' is required", { status: 400 });
}
