"use client";

import { useState } from "react";

import GalleryPlanPicker from "@/components/galleries/GalleryPlanPicker";
import type { GalleryBillingInterval } from "@/lib/gallery-plans";

export default function GalleryPricing() {
  const [interval, setInterval] = useState<GalleryBillingInterval>("month");
  return <GalleryPlanPicker interval={interval} onChange={setInterval} artistCount={8} />;
}
