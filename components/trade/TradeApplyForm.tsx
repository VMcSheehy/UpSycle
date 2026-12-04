"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TRADE_PROJECT_TYPES } from "@/lib/art-forms";
import { uploadViaPresignedPost } from "@/lib/browser-upload";

export default function TradeApplyForm() {
  const router = useRouter();
  const [firmName, setFirmName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [yearsInPractice, setYearsInPractice] = useState("5");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [projectTypes, setProjectTypes] = useState<string[]>([]);
  const [typicalBudget, setTypicalBudget] = useState("");
  const [memberships, setMemberships] = useState("");
  const [resaleCertificateUrl, setResaleCertificateUrl] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrors([]);
    const res = await fetch("/api/trade/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firmName,
        websiteUrl,
        roleTitle,
        yearsInPractice: Number.parseInt(yearsInPractice, 10),
        city,
        state,
        serviceArea,
        projectTypes,
        typicalBudget,
        memberships,
        resaleCertificateUrl: resaleCertificateUrl || undefined,
        acceptedTerms,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) {
      setErrors(data.errors ?? ["Something went wrong."]);
      return;
    }
    router.push("/trade/verify");
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {errors.map((error) => <p key={error} className="text-sm text-[var(--danger)]">{error}</p>)}
      <label className="block text-sm">Firm name<input className="form-input mt-2 w-full" required value={firmName} onChange={(e) => setFirmName(e.target.value)} /></label>
      <label className="block text-sm">Website or portfolio<input className="form-input mt-2 w-full" required value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://" /></label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm">Role<input className="form-input mt-2 w-full" required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} /></label>
        <label className="block text-sm">Years in practice<input className="form-input mt-2 w-full" type="number" min={0} value={yearsInPractice} onChange={(e) => setYearsInPractice(e.target.value)} /></label>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <input className="form-input" placeholder="City" required value={city} onChange={(e) => setCity(e.target.value)} />
        <input className="form-input" placeholder="State" required value={state} onChange={(e) => setState(e.target.value)} />
        <input className="form-input" placeholder="Service area" required value={serviceArea} onChange={(e) => setServiceArea(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm">Project types</legend>
        {TRADE_PROJECT_TYPES.map((type) => (
          <label key={type} className="mr-4 text-sm capitalize">
            <input type="checkbox" className="mr-2" checked={projectTypes.includes(type)} onChange={(e) => setProjectTypes((current) => e.target.checked ? [...current, type] : current.filter((item) => item !== type))} />
            {type}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">Typical art budget per project<input className="form-input mt-2 w-full" value={typicalBudget} onChange={(e) => setTypicalBudget(e.target.value)} /></label>
      <label className="block text-sm">License, ASID, or IIDA membership<input className="form-input mt-2 w-full" value={memberships} onChange={(e) => setMemberships(e.target.value)} /></label>
      <label className="block text-sm">
        Resale certificate
        <input className="mt-2 block" type="file" accept="image/*,application/pdf" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setResaleCertificateUrl(await uploadViaPresignedPost(file, "trade-documents"));
        }} />
      </label>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
        <span>I agree to the <Link href="/terms" className="underline">Terms</Link>, the <Link href="/terms/trade" className="underline">Trade Terms</Link>, and the <Link href="/privacy" className="underline">Privacy Policy</Link>.</span>
      </label>
      <button className="btn-primary" disabled={submitting || !acceptedTerms} type="submit">{submitting ? "Submitting…" : "Submit trade application"}</button>
    </form>
  );
}
