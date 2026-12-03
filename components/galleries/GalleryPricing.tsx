"use client";

import { useState } from "react";

import GalleryPlanPicker from "@/components/galleries/GalleryPlanPicker";
import type { BillingInterval } from "@/lib/tiers";

export default function GalleryPricing() {
  const [interval, setInterval] = useState<BillingInterval>("month");
  return <GalleryPlanPicker interval={interval} onChange={setInterval} artistCount={8} />;
}
