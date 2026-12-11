"use client";

import { CONCIERGE_FEE_LABEL } from "@/lib/trade-program";

export interface OpenConciergeProject {
  id: string;
  name: string;
  projectType: string;
}

export function ConciergeProjectPicker({
  projects,
  value,
  onChange,
}: {
  projects: OpenConciergeProject[];
  value: string;
  onChange: (id: string) => void;
}) {
  if (projects.length === 0) return null;
  return (
    <div className="mb-6 border border-[#C78A6E] bg-[#000000] p-4">
      <label className="block text-[0.65rem] font-medium uppercase tracking-[0.13em] text-[#D9A188]" htmlFor="concierge-project">
        Concierge project
      </label>
      <select
        id="concierge-project"
        className="mt-2 w-full border border-[#C78A6E] bg-[#000000] px-3 py-2 text-sm text-[#FFEBE4]"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">No project</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name} · {project.projectType}
          </option>
        ))}
      </select>
      <p className="mt-2 text-[0.72rem] font-light leading-relaxed text-[#ECB7A9]">
        Attach this order to an open hospitality or commercial project. {CONCIERGE_FEE_LABEL} is added on the
        trade price, before shipping. You pay it, and UpSycle keeps it.
      </p>
    </div>
  );
}
