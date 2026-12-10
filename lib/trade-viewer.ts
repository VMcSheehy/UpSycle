import { cache } from "react";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { tradeCheckoutExempt } from "@/lib/trade-program";

/** True only for a signed-in trade account that has been approved. */
export const viewerSeesTradePrices = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  const profile = await prisma.tradeProfile.findUnique({
    where: { userId: user.id },
    select: { approvalStatus: true },
  });
  return tradeCheckoutExempt(profile);
});
