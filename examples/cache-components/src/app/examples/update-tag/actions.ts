"use server";

import { updateTag } from "next/cache";

export async function refreshData() {
  updateTag("cc-update-tag");
}
