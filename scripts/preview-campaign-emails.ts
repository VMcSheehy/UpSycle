/**
 * Writes the three campaign letters as HTML files for review. Does not send mail.
 *
 *   npx tsx scripts/preview-campaign-emails.ts tmp/email-previews
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { sampleCampaignPreviews } from "../lib/campaign-email";

const outDir = path.resolve(process.argv[2] ?? "tmp/email-previews");
mkdirSync(outDir, { recursive: true });
copyFileSync(path.join(process.cwd(), "public/brand/lockup.webp"), path.join(outDir, "lockup.webp"));

const previews = sampleCampaignPreviews("lockup.webp");
for (const preview of previews) {
  const file = path.join(outDir, `${preview.file}.html`);
  writeFileSync(file, preview.letter.html);
  console.log(`${preview.letter.subject}\n  ${file}`);
}
