"use client";

import { useState } from "react";

import { uploadViaPresignedPost } from "@/lib/browser-upload";
import { ROSTER_BIO_MAX } from "@/lib/gallery-roster";

export interface RosterArtistEditor {
  id: string;
  name: string;
  approvalStatus: string;
  photoUrl: string | null;
  bio: string | null;
}

const labelClass =
  "mb-2 block text-[0.65rem] font-medium tracking-[0.13em] uppercase text-[var(--muted)]";
const inputClass =
  "w-full border border-[var(--border)] bg-[var(--panel2)] px-4 py-3 text-sm text-[var(--cream)] outline-none transition-colors placeholder:text-[rgba(245,237,224,0.3)] focus:border-[var(--rg-core)]";

export default function RosterProfileForm({ artist }: { artist: RosterArtistEditor }) {
  const [bio, setBio] = useState(artist.bio ?? "");
  const [photoUrl, setPhotoUrl] = useState(artist.photoUrl ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onPhoto(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setStatus("saving");
    setMessage("");
    try {
      const url = await uploadViaPresignedPost(file, "product-photos");
      setPhotoUrl(url);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");
    try {
      const res = await fetch(`/api/galleries/roster/${artist.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, photoUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as { errors?: string[] };
      if (!res.ok) {
        setStatus("error");
        setMessage(data.errors?.join(" ") || "Could not save this profile.");
        return;
      }
      setStatus("saved");
      setMessage("Saved.");
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="border border-[var(--border)] bg-[var(--charcoal)] p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-serif text-2xl text-[var(--cream)]">{artist.name}</h2>
        <p className="text-[0.65rem] uppercase tracking-[0.12em] text-[var(--muted)]">{artist.approvalStatus}</p>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="h-20 w-20 overflow-hidden bg-[var(--deep)]">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded portrait URL
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <label className="text-[0.65rem] uppercase tracking-[0.12em] text-[var(--rg-core)]">
          Portrait
          <input className="mt-2 block text-[var(--cream)]" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void onPhoto(event.target.files)} />
        </label>
      </div>
      <label className={labelClass} htmlFor={`bio-${artist.id}`}>
        Short bio
      </label>
      <textarea
        id={`bio-${artist.id}`}
        className={inputClass}
        rows={4}
        maxLength={ROSTER_BIO_MAX}
        value={bio}
        onChange={(event) => setBio(event.target.value)}
        placeholder="A few sentences buyers will read beside this artist."
      />
      <p className="mt-2 text-[0.75rem] text-[var(--muted)]">
        {bio.trim().length}/{ROSTER_BIO_MAX}. Optional. The portrait is optional too.
      </p>
      {message ? (
        <p className="mt-3 text-sm text-[#C78A6E]">{message}</p>
      ) : null}
      <button type="submit" className="btn-primary mt-4" disabled={status === "saving"}>
        {status === "saving" ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
