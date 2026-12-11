"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function MessageComposer({
  endpoint,
  extra,
  label,
  placeholder,
}: {
  endpoint: string;
  extra?: Record<string, string>;
  label: string;
  placeholder: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function upload(file: File): Promise<{ storageKey: string; contentType: string }> {
    const presign = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, contentType: file.type, keyPrefix: "message-images" }),
    });
    const data = await presign.json().catch(() => ({}));
    if (!presign.ok) {
      throw new Error(typeof data.error === "string" ? data.error : "The image could not be uploaded.");
    }
    const form = new FormData();
    for (const [key, value] of Object.entries(data.fields as Record<string, string>)) form.append(key, value);
    form.append("file", file);
    const posted = await fetch(data.uploadUrl as string, { method: "POST", body: form });
    if (!posted.ok) throw new Error("The image could not be uploaded.");
    return { storageKey: data.key as string, contentType: file.type };
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const attachments = [];
      for (const file of files.slice(0, 4)) attachments.push(await upload(file));
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, attachments, ...extra }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : "The note could not be sent.");
        return;
      }
      setBody("");
      setFiles([]);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The note could not be sent.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6">
      <label className="mb-2 block text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]" htmlFor="message-body">
        {label}
      </label>
      <textarea
        id="message-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder}
        rows={4}
        maxLength={2000}
        className="w-full border border-[#C78A6E]/40 bg-[#000000] px-4 py-3 text-[0.92rem] font-light text-[#FFEBE4] outline-none placeholder:text-[#ECB7A9]/70 focus:border-[#C78A6E]"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="text-[0.72rem] font-light text-[#ECB7A9]">
          Reference images
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="mt-1 block text-[0.72rem] text-[#FFEBE4]"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 4))}
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="border border-[#C78A6E] bg-[#C78A6E] px-5 py-3 text-[0.68rem] font-medium uppercase tracking-[0.14em] text-[#000000] disabled:opacity-60"
        >
          {pending ? "Sending" : "Send"}
        </button>
      </div>
      {error ? <p className="mt-3 text-[0.82rem] text-[#ECB7A9]">{error}</p> : null}
    </form>
  );
}
