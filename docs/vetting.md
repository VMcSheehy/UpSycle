# Application vetting

Victoria reviews every artist and gallery application from `/admin/applications`. Vivian, her assistant, runs an authenticity check and posts a verdict. The owner always gets an email when someone applies, when a check needs a person, and when an applicant reaches out after a decision.

Visible copy on the site never uses craft, crafts, handmade, or upcycled. The name UpSycle is fine. Status chips use only `#C78A6E`, `#D9A188`, `#ECB7A9`, `#FFEBE4`, `#FFFFFF`, and `#000000`.

## Statuses

`SUBMITTED` → `VETTING` → one of `AUTO_APPROVED`, `NEEDS_REVIEW`, `AUTO_DECLINED`.

An applicant who was not accepted may move the row to `APPEALED` once. The owner then records a final `APPROVED` or `DECLINED`.

`AUTO_APPROVED` runs the same approval as a manual approval: the shop or gallery becomes approved, a Stripe Express account is opened when Stripe is configured, and the storefront letter goes out from `hello@upsyclemarket.com`. A decline uses the same shortened letter, with a Reach out to Victoria link when the applicant has not written yet.

## Settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `VETTING_AUTO_APPLY` | `true` | When `true`, a high-confidence pass auto-approves and a high-confidence fail auto-declines. Medium or low confidence, and a `review` verdict, always become `NEEDS_REVIEW`. When `false`, every finished check waits for the owner. Vivian's recommendation is still stored and shown. |
| `ADMIN_ALERT_EMAIL` | `vmcsheehy@upsyclemarket.com` | Owner letters. Delivery uses the existing SES helper and the same gates as other audience mail (`DEMO_MODE`, tests, `SES_PRODUCTION_ACCESS`, and `SES_FROM_EMAIL`). |
| `VETTING_WEBHOOK_URL` | unset | Where UpSycle POSTs a new application. If unset, the row stays in New until Vivian polls. |
| `VETTING_WEBHOOK_SECRET` | unset | HMAC key for `X-UpSycle-Signature`. If the URL is set and the secret is not, the webhook is not sent. |
| `VETTING_API_TOKEN` | unset | Bearer token for Vivian's callback and the pending poll. If unset, those routes refuse every caller. |

## Outbound webhook

On submit, if `VETTING_WEBHOOK_URL` and `VETTING_WEBHOOK_SECRET` are set, UpSycle POSTs the raw JSON body below.

Header: `X-UpSycle-Signature: sha256=<hex>`

The hex is HMAC SHA-256 of the exact request body, using `VETTING_WEBHOOK_SECRET`. Compare with a constant-time check.

```json
{
  "event": "application.submitted",
  "applicationId": "uuid",
  "kind": "artist",
  "submittedAt": "2026-12-10T18:00:00.000Z",
  "applicant": {
    "name": "Soren Blake",
    "email": "soren@example.com",
    "discipline": "Painting"
  },
  "links": {
    "website": "https://sorenblake.example",
    "instagram": "https://instagram.com/sorenblake.example",
    "portfolio": "https://sorenblake.example/works"
  },
  "originalWorkAttested": true,
  "callbackUrl": "https://upsyclemarket.com/api/admin/vetting/uuid"
}
```

`kind` is `artist` or `gallery`. A missing link is `null`. `originalWorkAttested` is true when the applicant checked that the work is their own and is not AI-generated.

## Callback

`POST /api/admin/vetting/{applicationId}`

```
Authorization: Bearer <VETTING_API_TOKEN>
Content-Type: application/json
```

```json
{
  "verdict": "pass",
  "confidence": "high",
  "summary": "Independent painting studio. Site and Instagram match.",
  "findings": [
    { "rule": "Independent artist", "detail": "One painter, one studio.", "url": "https://sorenblake.example" }
  ],
  "rulesFailed": []
}
```

`verdict` is `pass`, `review`, or `fail`. `confidence` is `high`, `medium`, or `low`. `summary` is required. `findings` is an array of `{ rule, detail, url? }` or plain strings. `rulesFailed` is an array of rule keys from the table below. Leave it empty when nothing failed. A `pass` that includes `ai_generated` is stored as a `fail`.

The route accepts the body only while the application is `SUBMITTED` or `VETTING`. A later post returns 409. On success the JSON is `{ "applicationId", "status" }` where status is `AUTO_APPROVED`, `NEEDS_REVIEW`, or `AUTO_DECLINED`. `checkedBy` is stored as `Vivian`.

## Pending poll

`GET /api/admin/vetting/pending` with the same bearer token.

```json
{
  "applications": [
    {
      "event": "application.submitted",
      "applicationId": "uuid",
      "kind": "gallery",
      "submittedAt": "2026-12-10T18:00:00.000Z",
      "applicant": { "name": "Atelier Sol", "email": "atelier@example.com", "discipline": "Glass, Jewelry" },
      "links": { "website": "https://ateliersol.example", "instagram": "https://instagram.com/ateliersol.example", "portfolio": null },
      "originalWorkAttested": true,
      "callbackUrl": "https://upsyclemarket.com/api/admin/vetting/uuid",
      "status": "SUBMITTED"
    }
  ]
}
```

`status` is `SUBMITTED` or `VETTING`.

## Rules Vivian follows

Accept only when all of these hold. Put the key in `rulesFailed` when a rule does not.

| Key | Rule |
| --- | --- |
| `independent_artist` | The applicant is an independent artist or a real gallery. |
| `in_scope_discipline` | The work is jewelry, painting, photography, glass, or woodworking. |
| `original_work` | The work is original. It is not resold, mass-produced, dropshipped, or copied from someone else. |
| `ai_generated` | AI-generated work is not permitted. This includes AI-assisted work. Disclosure does not make it acceptable. This is an outright ban. |
| `verifiable_presence` | There is a verifiable presence: a website, social accounts, shows, or press, with a consistent identity. |
| `quality` | The quality fits an elite fine-art marketplace for collectors, galleries, and interior designers. |
| `no_clothing` | There is no clothing. |
| `prohibited_items` | There are no prohibited items. |

A high-confidence pass means every rule holds. A high-confidence fail means a rule clearly does not. Anything uncertain, including medium or low confidence, is `review` or a pass/fail that the owner must see. Name the failed rule by its key in `rulesFailed`. `ai_generated` fails the application even when the applicant discloses the work.

## Reach-out

The decline letter includes Reach out to Victoria. That page accepts one message and optional links, moves the application to `APPEALED`, and emails the owner. A second message for the same application is refused. The applicant's dashboard shows Under review, Approved, Not accepted (with the reach-out link), or Reach-out received.

Owner actions on the detail page are Approve, Request more info, Not accept, and Override. Each is written to the audit log with who did it and when.
