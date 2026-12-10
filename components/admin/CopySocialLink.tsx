"use client";

import { useMemo, useState, type FormEvent } from "react";

import { SOCIAL_PLATFORMS, type SocialTargetKind } from "@/lib/social-links";

interface Choice {
  id: string;
  label: string;
}

interface CopySocialLinkProps {
  targetType?: SocialTargetKind;
  productId?: string;
  sellerProfileId?: string;
  categorySlug?: string;
  url?: string;
  defaultCampaign?: string;
  listings?: Choice[];
  artists?: Choice[];
  categories?: Choice[];
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export default function CopySocialLink({
  targetType,
  productId,
  sellerProfileId,
  categorySlug,
  url,
  defaultCampaign = "",
  listings = [],
  artists = [],
  categories = [],
}: CopySocialLinkProps) {
  const picker = !targetType;
  const [kind, setKind] = useState<SocialTargetKind>(targetType ?? "listing");
  const [listingId, setListingId] = useState(productId ?? listings[0]?.id ?? "");
  const [artistId, setArtistId] = useState(sellerProfileId ?? artists[0]?.id ?? "");
  const [category, setCategory] = useState(categorySlug ?? categories[0]?.id ?? "");
  const [linkUrl, setLinkUrl] = useState(url ?? "");
  const [platform, setPlatform] = useState("instagram");
  const [campaign, setCampaign] = useState(defaultCampaign);
  const [shortPath, setShortPath] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const absolute = useMemo(() => {
    if (!shortPath || typeof window === "undefined") return shortPath;
    return new URL(shortPath, window.location.origin).toString();
  }, [shortPath]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/social-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: kind,
          productId: kind === "listing" ? listingId : undefined,
          sellerProfileId: kind === "artist" ? artistId : undefined,
          categorySlug: kind === "category" ? category : undefined,
          url: kind === "url" ? linkUrl : undefined,
          platform,
          campaign,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setShortPath(null);
        setNotice(data.error ?? "Could not create the link.");
        return;
      }
      const full = new URL(data.path, window.location.origin).toString();
      setShortPath(data.path);
      const copied = await copyText(full);
      setNotice(copied ? "Link copied" : "Copy this link");
    } catch {
      setNotice("Could not create the link.");
    } finally {
      setPending(false);
    }
  }

  const fieldClass = "mt-1 w-full border border-[#C78A6E] bg-[#000000] px-2 py-2 text-[0.8rem] text-[#FFEBE4]";

  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      {picker && (
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Destination
          <select className={fieldClass} value={kind} onChange={(event) => setKind(event.target.value as SocialTargetKind)}>
            <option value="listing">Listing</option>
            <option value="artist">Artist</option>
            <option value="category">Category</option>
            <option value="home">Homepage</option>
            <option value="url">URL</option>
          </select>
        </label>
      )}
      {picker && kind === "listing" && (
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Listing
          <select className={fieldClass} value={listingId} onChange={(event) => setListingId(event.target.value)}>
            {listings.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {picker && kind === "artist" && (
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Artist
          <select className={fieldClass} value={artistId} onChange={(event) => setArtistId(event.target.value)}>
            {artists.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {picker && kind === "category" && (
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          Category
          <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {picker && kind === "url" && (
        <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
          URL
          <input className={fieldClass} value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="/browse" />
        </label>
      )}
      <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
        Platform
        <select className={fieldClass} value={platform} onChange={(event) => setPlatform(event.target.value)}>
          {SOCIAL_PLATFORMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">
        Campaign
        <input
          className={fieldClass}
          value={campaign}
          onChange={(event) => setCampaign(event.target.value)}
          placeholder="spring-edit"
          required
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="border border-[#C78A6E] bg-[#C78A6E] px-3 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-[#000000] disabled:opacity-60"
      >
        {pending ? "Creating…" : notice === "Link copied" ? "Link copied" : "Copy social link"}
      </button>
      {absolute && (
        <input
          readOnly
          value={absolute}
          aria-label="Social link"
          onFocus={(event) => event.currentTarget.select()}
          className="w-full border border-[#C78A6E] bg-[#000000] px-2 py-2 text-[0.75rem] text-[#FFFFFF]"
        />
      )}
      {notice && notice !== "Link copied" && <p className="text-[0.75rem] text-[#ECB7A9]">{notice}</p>}
    </form>
  );
}
