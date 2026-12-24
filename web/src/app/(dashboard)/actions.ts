"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function updateSignalStatus(
  signalId: string,
  status: "NEW" | "REVIEWED" | "DISMISSED"
) {
  const session = await auth();
  if (!session) {
    throw new Error("Not authenticated");
  }

  await prisma.signal.update({
    where: { id: signalId },
    data: { status },
  });

  revalidatePath("/");
}
