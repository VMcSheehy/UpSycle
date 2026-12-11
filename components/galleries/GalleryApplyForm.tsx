"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ART_FORMS } from "@/lib/art-forms";
import { GALLERY_ORIGINAL_WORK_ATTESTATION } from "@/lib/original-work";
import GalleryPlanPicker from "@/components/galleries/GalleryPlanPicker";
import { suggestedGalleryPlan, type GalleryPlanId } from "@/lib/gallery-plans";
import type { BillingInterval } from "@/lib/tiers";
import { uploadViaPresignedPost } from "@/lib/browser-upload";

export default function GalleryApplyForm() {
  const router = useRouter();
  const [galleryName, setGalleryName] = useState("");
  const [legalEntity, setLegalEntity] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [yearsOperating, setYearsOperating] = useState("1");
  const [artistCount, setArtistCount] = useState("4");
  const [mediums, setMediums] = useState<string[]>([]);
  const [roster, setRoster] = useState("Ada Lorde, https://example.com/ada");
  const [photos, setPhotos] = useState<string[]>([]);
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [plan, setPlan] = useState<GalleryPlanId>("STUDIO");
  const [foundingClaim, setFoundingClaim] = useState(false);
  const [consignmentConfirmed, setConsignmentConfirmed] = useState(false);
  const [originalWorkAttested, setOriginalWorkAttested] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [tradeDisclosureAcknowledged, setTradeDisclosureAcknowledged] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const count = Number.parseInt(artistCount, 10) || 0;
  const suggested = useMemo(() => suggestedGalleryPlan(count), [count]);

  async function onPhotos(files: FileList | null) {
    if (!files) return;
    const uploaded: string[] = [];
    for (const file of Array.from(files).slice(0, 5)) {
      uploaded.push(await uploadViaPresignedPost(file, "seller-sample-photos"));
    }
    setPhotos(uploaded);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrors([]);
    const artists = roster
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, ...rest] = line.split(",");
        return { name: name.trim(), links: rest.map((part) => part.trim()).filter(Boolean) };
      });
    const res = await fetch("/api/galleries/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        galleryName,
        legalEntity,
        line1,
        city,
        state,
        postalCode,
        country: "US",
        websiteUrl,
        instagramUrl,
        yearsOperating: Number.parseInt(yearsOperating, 10),
        artistCount: count,
        mediums,
        roster: artists,
        consignmentConfirmed,
        originalWorkAttested,
        plan,
        billingInterval: interval,
        foundingClaim,
        acceptedTerms,
        tradeDisclosureAcknowledged,
        samplePhotoUrls: photos,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) {
      setErrors(data.errors ?? ["Something went wrong."]);
      return;
    }
    router.push("/galleries/pending");
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      {errors.length > 0 && (
        <ul className="border border-[var(--danger)] p-4 text-sm text-[var(--danger)]">
          {errors.map((error) => <li key={error}>{error}</li>)}
        </ul>
      )}
      <label className="block text-sm">Gallery name<input className="form-input mt-2 w-full" required value={galleryName} onChange={(e) => setGalleryName(e.target.value)} /></label>
      <label className="block text-sm">Legal entity<input className="form-input mt-2 w-full" required value={legalEntity} onChange={(e) => setLegalEntity(e.target.value)} /></label>
      <label className="block text-sm">Address<input className="form-input mt-2 w-full" required value={line1} onChange={(e) => setLine1(e.target.value)} /></label>
      <div className="grid gap-4 md:grid-cols-3">
        <input className="form-input" placeholder="City" required value={city} onChange={(e) => setCity(e.target.value)} />
        <input className="form-input" placeholder="State" required value={state} onChange={(e) => setState(e.target.value)} />
        <input className="form-input" placeholder="Postal code" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
      </div>
      <label className="block text-sm">Website<input className="form-input mt-2 w-full" required value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://" /></label>
      <label className="block text-sm">Instagram<input className="form-input mt-2 w-full" required value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://instagram.com/" /></label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm">Years operating<input className="form-input mt-2 w-full" type="number" min={0} value={yearsOperating} onChange={(e) => setYearsOperating(e.target.value)} /></label>
        <label className="block text-sm">Artists represented<input className="form-input mt-2 w-full" type="number" min={2} value={artistCount} onChange={(e) => { setArtistCount(e.target.value); setPlan(suggestedGalleryPlan(Number.parseInt(e.target.value, 10) || 0)); }} /></label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm">Mediums</legend>
        <div className="flex flex-wrap gap-3">
          {ART_FORMS.map((form) => (
            <label key={form.id} className="text-sm">
              <input
                type="checkbox"
                className="mr-2"
                checked={mediums.includes(form.id)}
                onChange={(e) => setMediums((current) => e.target.checked ? [...current, form.id] : current.filter((id) => id !== form.id))}
              />
              {form.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        Roster, one artist per line, name then links
        <textarea className="form-input mt-2 w-full" rows={5} value={roster} onChange={(e) => setRoster(e.target.value)} />
      </label>
      <label className="block text-sm">
        Five representative photographs
        <input className="mt-2 block" type="file" accept="image/*" multiple onChange={(e) => void onPhotos(e.target.files)} />
      </label>
      <p className="text-sm text-[var(--muted2)]">Suggested plan for {count || 0} artists: {suggested}.</p>
      <GalleryPlanPicker interval={interval} onChange={setInterval} artistCount={count} selected={plan} onSelect={setPlan} />
      <label className="flex gap-3 text-sm"><input type="checkbox" checked={foundingClaim} onChange={(e) => setFoundingClaim(e.target.checked)} /> Claim a Founding Gallery place, if one of the first 20 remains.</label>
      <label className="flex gap-3 text-sm"><input type="checkbox" checked={consignmentConfirmed} onChange={(e) => setConsignmentConfirmed(e.target.checked)} /> I hold a consignment agreement with each artist.</label>
      <div className="border border-[#C78A6E] bg-[#000000] p-4 text-[#FFEBE4]">
        <h2 className="font-serif text-2xl text-[#FFFFFF]">Selling to the trade</h2>
        <p className="mt-3 text-sm font-light leading-relaxed text-[#ECB7A9]">
          Approved interior designers and trade members buy at the trade price: the list price minus the
          discount you set on each piece (10–25%, default 15%). UpSycle keeps 10% of the trade price on
          trade orders only, taken from the gallery payout. Regular sales have 0% commission. You can turn
          trade pricing off for a piece. The buyer pays shipping.{" "}
          <Link href="/sell#selling-to-the-trade" className="text-[#D9A188] underline">
            Full explanation
          </Link>
        </p>
        <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            className="mt-1"
            checked={tradeDisclosureAcknowledged}
            onChange={(event) => setTradeDisclosureAcknowledged(event.target.checked)}
          />
          <span>I understand that trade members buy at my trade discount and UpSycle keeps 10% of the trade price on trade orders</span>
        </label>
      </div>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" checked={originalWorkAttested} onChange={(e) => setOriginalWorkAttested(e.target.checked)} required />
        <span>{GALLERY_ORIGINAL_WORK_ATTESTATION}</span>
      </label>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
        <span>I agree to the <Link href="/terms" className="underline">Terms</Link>, the <Link href="/terms/gallery" className="underline">Gallery Agreement</Link>, and the <Link href="/privacy" className="underline">Privacy Policy</Link>.</span>
      </label>
      <button className="btn-primary" type="submit" disabled={submitting || !acceptedTerms || !consignmentConfirmed || !tradeDisclosureAcknowledged || !originalWorkAttested}>{submitting ? "Submitting…" : "Submit gallery application"}</button>
    </form>
  );
}
