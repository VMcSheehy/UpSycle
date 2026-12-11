import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

import {
  AUDIENCE_FROM_EMAIL,
  buildAudienceEmail,
  type AudienceEmailInput,
} from "@/lib/audience-email";
import { isDemoMode } from "@/lib/demo-mode";
import { logError, logInfo } from "@/lib/log";

let client: SESv2Client | undefined;

function sesClient(): SESv2Client {
  if (!client) {
    client = new SESv2Client({ region: process.env.AWS_REGION || process.env.COGNITO_REGION || "us-west-2" });
  }
  return client;
}

/**
 * Real delivery waits on SES production access. Tests and local runs hold
 * the letter so we never write to a real inbox from a fixture.
 */
export function audienceEmailMaySend(): boolean {
  if (isDemoMode()) return false;
  if (process.env.NODE_ENV === "test") return false;
  if (process.env.SES_PRODUCTION_ACCESS !== "true") return false;
  if (!process.env.SES_FROM_EMAIL?.trim()) return false;
  return true;
}

export async function sendAudienceEmail(
  input: AudienceEmailInput & { to: string },
): Promise<"sent" | "held" | "failed"> {
  const letter = buildAudienceEmail(input);
  if (isDemoMode()) {
    logInfo("demo-email", { to: input.to, subject: letter.subject, text: letter.text });
    return "held";
  }
  if (!audienceEmailMaySend()) {
    logInfo("audience-email.held", { id: input.id, to: input.to, subject: letter.subject });
    return "held";
  }
  try {
    await sesClient().send(
      new SendEmailCommand({
        FromEmailAddress: AUDIENCE_FROM_EMAIL,
        ReplyToAddresses: ["support@upsyclemarket.com"],
        Destination: { ToAddresses: [input.to] },
        Content: {
          Simple: {
            Subject: { Data: letter.subject, Charset: "UTF-8" },
            Body: {
              Html: { Data: letter.html, Charset: "UTF-8" },
              Text: { Data: letter.text, Charset: "UTF-8" },
            },
          },
        },
      }),
    );
    logInfo("audience-email.sent", { id: input.id, to: input.to });
    return "sent";
  } catch (err) {
    logError("audience-email.failed", err, { id: input.id, to: input.to });
    return "failed";
  }
}
