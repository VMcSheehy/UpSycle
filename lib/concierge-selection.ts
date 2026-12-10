const STORAGE_KEY = "upsycle-concierge-project";

export function readConciergeProjectId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(STORAGE_KEY) ?? "";
}

export function writeConciergeProjectId(id: string): void {
  if (typeof window === "undefined") return;
  if (!id) window.localStorage.removeItem(STORAGE_KEY);
  else window.localStorage.setItem(STORAGE_KEY, id);
}
