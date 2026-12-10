import { AUDIENCE_FROM_EMAIL } from "@/lib/audience-email";
import { audienceEmailMaySend } from "@/lib/audience-mail";
import { logInfo } from "@/lib/log";
import { sendHtmlEmail } from "@/lib/order-email";
import { adminAlertEmail, buildOwnerAlert, type OwnerAlertKind } from "@/lib/vetting";

export async function sendOwnerAlert(input: {
  kind: OwnerAlertKind;
  name: string;
  applicantKind: "Artist" | "Gallery";
  discipline: string | null;
  reviewUrl: string;
  summary?: string | null;
}): Promise<"sent" | "held" | "failed"> {
  const letter = buildOwnerAlert(input);
  const to = adminAlertEmail();
  if (!audienceEmailMaySend()) {
    logInfo("owner-alert.held", { to, kind: input.kind, subject: letter.subject, text: letter.text });
    return "held";
  }
  const result = await sendHtmlEmail({
    to,
    from: AUDIENCE_FROM_EMAIL,
    subject: letter.subject,
    html: letter.html,
    text: letter.text,
  });
  if (result === "skipped") return "held";
  return result;
}
