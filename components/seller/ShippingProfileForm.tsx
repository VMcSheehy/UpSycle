"use client";

import { useState } from "react";

import { PACKAGE_PRESETS, type ParcelCarrier, type ServiceLevel } from "@/lib/shipping";

export interface ShippingProfileValue {
  handlingDays: number;
  carriers: ParcelCarrier[];
  serviceLevel: ServiceLevel;
  insuranceRequired: boolean;
  signatureRequired: boolean;
  defaultPresetId: string | null;
  presets: Array<{ id: string; name: string; lengthIn: number; widthIn: number; heightIn: number; weightOz: number }>;
}

const inputClass = "w-full border border-[#C78A6E] bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] outline-none";

export default function ShippingProfileForm({ initial }: { initial: ShippingProfileValue }) {
  const [handlingDays, setHandlingDays] = useState(String(initial.handlingDays));
  const [carriers, setCarriers] = useState<ParcelCarrier[]>(initial.carriers);
  const [serviceLevel, setServiceLevel] = useState<ServiceLevel>(initial.serviceLevel);
  const [insuranceRequired, setInsuranceRequired] = useState(initial.insuranceRequired);
  const [signatureRequired, setSignatureRequired] = useState(initial.signatureRequired);
  const [defaultPresetId, setDefaultPresetId] = useState(initial.defaultPresetId ?? "");
  const [presets, setPresets] = useState(initial.presets);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updatePreset(index: number, patch: Partial<(typeof presets)[number]>) {
    setPresets((current) => current.map((preset, i) => (i === index ? { ...preset, ...patch } : preset)));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/sellers/shipping-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handlingDays: Number.parseInt(handlingDays, 10),
          carriers,
          serviceLevel,
          insuranceRequired,
          signatureRequired,
          defaultPresetId: PACKAGE_PRESETS.some((preset) => preset.id === defaultPresetId)
            ? defaultPresetId
            : (presets.find((preset) => preset.id === defaultPresetId || preset.name === defaultPresetId)?.name ?? null),
          presets: presets.map((preset) => ({
            name: preset.name,
            lengthIn: preset.lengthIn,
            widthIn: preset.widthIn,
            heightIn: preset.heightIn,
            weightOz: preset.weightOz,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.errors?.[0] ?? "Could not save shipping defaults.");
        return;
      }
      setMessage("Shipping defaults saved. New listings start with these choices.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} id="shipping-profile" className="border border-[#ECB7A9] bg-[#FFEBE4] p-6 text-[#000000] md:p-8">
      <h2 className="font-serif text-xl">Shipping defaults</h2>
      <p className="mt-2 text-[0.85rem] leading-relaxed">
        Optional. These choices pre-fill a new listing. Buyers still pay the carrier rate at checkout.
      </p>
      <div className="mt-5 flex flex-wrap gap-4 text-sm">
        {(["USPS", "UPS", "FEDEX"] as const).map((carrier) => (
          <label key={carrier} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={carriers.includes(carrier)}
              onChange={(event) =>
                setCarriers((current) =>
                  event.target.checked ? [...current, carrier] : current.filter((item) => item !== carrier),
                )
              }
            />
            {carrier === "FEDEX" ? "FedEx" : carrier}
          </label>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-[0.75rem] uppercase tracking-[0.12em]">
          Service level
          <select className={`${inputClass} mt-2 normal-case tracking-normal`} value={serviceLevel} onChange={(event) => setServiceLevel(event.target.value === "expedited" ? "expedited" : "ground")}>
            <option value="ground">Ground</option>
            <option value="expedited">Expedited</option>
          </select>
        </label>
        <label className="text-[0.75rem] uppercase tracking-[0.12em]">
          Handling time (business days)
          <input className={`${inputClass} mt-2`} type="number" min={1} max={21} value={handlingDays} onChange={(event) => setHandlingDays(event.target.value)} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={insuranceRequired} onChange={(event) => setInsuranceRequired(event.target.checked)} />
          Insurance required
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={signatureRequired} onChange={(event) => setSignatureRequired(event.target.checked)} />
          Signature required
        </label>
      </div>
      <label className="mt-4 block text-[0.75rem] uppercase tracking-[0.12em]">
        Default package
        <select className={`${inputClass} mt-2 normal-case tracking-normal`} value={defaultPresetId} onChange={(event) => setDefaultPresetId(event.target.value)}>
          <option value="">None</option>
          <optgroup label="Standard packages">
            {PACKAGE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </optgroup>
          {presets.length > 0 ? (
            <optgroup label="Saved packages">
              {presets.map((preset) => (
                <option key={preset.id || preset.name} value={preset.id || preset.name}>
                  {preset.name || "Untitled package"}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      <div className="mt-6 space-y-3">
        <div className="text-[0.75rem] uppercase tracking-[0.12em]">Saved packages</div>
        {presets.map((preset, index) => (
          <div key={preset.id || index} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <input className={`${inputClass} col-span-2`} placeholder="Name" value={preset.name} onChange={(event) => updatePreset(index, { name: event.target.value })} />
            <input className={inputClass} type="number" step={0.1} placeholder="L" value={preset.lengthIn || ""} onChange={(event) => updatePreset(index, { lengthIn: Number(event.target.value) })} />
            <input className={inputClass} type="number" step={0.1} placeholder="W" value={preset.widthIn || ""} onChange={(event) => updatePreset(index, { widthIn: Number(event.target.value) })} />
            <input className={inputClass} type="number" step={0.1} placeholder="H" value={preset.heightIn || ""} onChange={(event) => updatePreset(index, { heightIn: Number(event.target.value) })} />
            <input className={inputClass} type="number" step={0.1} placeholder="oz" value={preset.weightOz || ""} onChange={(event) => updatePreset(index, { weightOz: Number(event.target.value) })} />
          </div>
        ))}
        <button
          type="button"
          className="text-[0.75rem] uppercase tracking-[0.12em] text-[#C78A6E]"
          onClick={() => setPresets((current) => [...current, { id: "", name: "", lengthIn: 0, widthIn: 0, heightIn: 0, weightOz: 0 }])}
        >
          Add a package
        </button>
      </div>
      {error ? <p className="mt-3 text-sm">{error}</p> : null}
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <button type="submit" disabled={saving} className="mt-5 bg-[#000000] px-5 py-3 text-[0.68rem] font-semibold tracking-[0.16em] text-[#FFFFFF] uppercase disabled:opacity-50">
        {saving ? "Saving…" : "Save shipping defaults"}
      </button>
    </form>
  );
}
