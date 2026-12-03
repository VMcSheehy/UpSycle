import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { sampleAudienceEmails } from "../lib/audience-email";

const outDir = process.argv[2] ?? "tmp/audience-emails";
mkdirSync(outDir, { recursive: true });

for (const letter of sampleAudienceEmails()) {
  const file = join(outDir, `${letter.id}.html`);
  writeFileSync(file, letter.html);
  console.log(file);
}
