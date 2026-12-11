// Approved automated email packet v3, letters that are not sent yet.
// Trial length is 14 days. Plan display names are Masterwork, Exhibition, and Atelier.
// EMAIL_CAMPAIGNS_ENABLED and SES_PRODUCTION_ACCESS stay off; nothing here sends.

export interface PacketLetter {
  id: string;
  name: string;
  subject: string;
  preview: string;
  body: string;
}

export const UNSENT_EMAIL_PACKET: PacketLetter[] = [
  {
    id: "19",
    name: "Annual renewal reminder",
    subject: "Your UpSycle plan renews on [Renewal date]",
    preview: "",
    body: "Hi [First name],\n\nA note before your annual plan renews.\n\n• Plan: [Plan name]\n• Renews on: [Renewal date]\n• Amount: [Annual price] (plus [Extra artists amount] for galleries over 30 artists)\n• Card: [Card brand] ending [Last 4]\n\nTo change plans, update your card or cancel before [Renewal date], visit your billing settings. If you cancel, your plan stays active until the end of the paid term.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "20",
    name: "Plan confirmation (subscription started)",
    subject: "Your UpSycle plan is confirmed: [Plan name]",
    preview: "",
    body: "Hi [First name],\n\nWelcome to [Plan name]. Here are your plan terms for your records.\n\n• Price: [Plan price] a [month/year], charged automatically until you cancel.\n• Free trial: [Trial length] ([14 days], or 3 months for FOUNDING50), first charge on [First charge date].\n• FOUNDING50 (first 50 Founding Artists): 3 months free, then 50% off for 9 months, then the regular price.\n• Cancel any time in your billing settings. Your plan stays active to the end of the period you have paid for.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "21",
    name: "Free trial ending soon",
    subject: "Your free trial ends on [Trial end date]",
    preview: "",
    body: "Hi [First name],\n\nYour free trial of [Plan name] ends on [Trial end date].\n\n• From [Trial end date]: [Plan price] a [month/year] (FOUNDING50: 50% off for 9 months, then the regular price).\n• Nothing to do to continue. Your listings stay live.\n• To change plans or cancel without charge, visit your billing settings before [Trial end date].\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "22",
    name: "Payment could not be processed",
    subject: "Action needed: update your payment for UpSycle",
    preview: "",
    body: "Hi [First name],\n\nWe were unable to process [Amount] for your [Plan name] plan.\n\n• Please update your card in your billing settings.\n• We will try again on [Next retry date].\n• Your shop stays live while we retry. If payment cannot be completed by [Final date], listings will be paused.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "23",
    name: "Plan cancelled",
    subject: "Your UpSycle plan has been cancelled",
    preview: "",
    body: "Hi [First name],\n\nYour cancellation of [Plan name] is confirmed.\n\n• Your plan stays active until [End date]. You will not be charged again.\n• After [End date], your shop and listings will no longer appear on UpSycle.\n• Changed your mind? Restart any time in your billing settings.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "24",
    name: "Plan changed",
    subject: "Your UpSycle plan is now [New plan name]",
    preview: "",
    body: "Hi [First name],\n\nYour plan change is confirmed.\n\n• New plan: [New plan name], [New price] a [month/year]\n• Effective: [Effective date]\n• Proration: [Proration amount] on your next invoice\n• FOUNDING50: your 50% discount continues for its remaining months.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "25",
    name: "Price change notice",
    subject: "An update to your UpSycle plan price",
    preview: "",
    body: "Hi [First name],\n\nWe are writing ahead of a change to the price of [Plan name].\n\n• Current price: [Current price] a [month/year]\n• New price: [New price] a [month/year], from [Effective date]\n• To keep your current plan, nothing is needed. To change plans or cancel before [Effective date], visit your billing settings.\n\nManage billing: [Billing settings link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have an account at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "26",
    name: "Sold: you have a new order",
    subject: "Sold: [Piece title]",
    preview: "",
    body: "Hi [First name],\n\nCongratulations. [Piece title] has sold.\n\n• Order: [Order reference]\n• Sale price: [Sale price]. Your payout is the full price.\n• Ship to: [Buyer city, state]\n• Next step: buy your label and ship from your sales page within [Ship-by days] business days.\n\nPrepare the shipment: https://upsyclemarket.com/sell/sales\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have a shop on UpSycle. support@upsyclemarket.com",
  },
  {
    id: "27",
    name: "Payout sent",
    subject: "Your payout of [Payout amount] is on its way",
    preview: "",
    body: "Hi [First name],\n\nA payout of [Payout amount] is on its way to your bank account ending [Last 4].\n\n• For: [Order reference(s)]\n• Expected arrival: [Arrival date]\n\nView your sales: https://upsyclemarket.com/sell/sales\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have a shop on UpSycle. support@upsyclemarket.com",
  },
  {
    id: "28",
    name: "Finish your payout setup",
    subject: "One step left: connect your payouts",
    preview: "",
    body: "Hi [First name],\n\nYour storefront is almost ready. Connect your payouts through Stripe so your shop can go live.\n\n• Takes about 5 minutes; Stripe asks for your legal name, tax details and bank account.\n• UpSycle never sees or stores your bank details.\n• Your shop is published once payouts are verified.\n\nFinish setup: https://upsyclemarket.com/sell/onboarding\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because your application at upsyclemarket.com was approved. support@upsyclemarket.com",
  },
  {
    id: "29",
    name: "Gallery artist invitation",
    subject: "[Gallery name] invites you to UpSycle Market",
    preview: "",
    body: "Hi [Artist name],\n\n[Gallery name] would like to present your work on UpSycle Market, the curated home for original fine art.\n\n• You appear with [Gallery name] beside your name, with Exhibition visibility.\n• [Gallery name] manages your listings and payouts under your consignment agreement.\n• Each artist is personally reviewed by our curators.\n\nAccept your invitation: [Invitation link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because [Gallery name] invited you at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "30",
    name: "Highlight confirmed",
    subject: "Your highlight is reserved: [Placement]",
    preview: "",
    body: "Hi [First name],\n\nThank you. Your highlight is reserved.\n\n• Placement: [Placement, e.g. Home highlight]\n• Dates: [Start date] to [End date]\n• Price: [Price] ([Weekly price] a week)\n\nView your marketing page: https://upsyclemarket.com/sell/marketing\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have a shop on UpSycle. support@upsyclemarket.com",
  },
  {
    id: "31",
    name: "Weekly spotlight selection",
    subject: "You have been selected for this week's spotlight",
    preview: "",
    body: "Hi [First name],\n\nWe are delighted to share that [Shop or artist name] has been selected for this week's spotlight.\n\n• Placement: [Placement]\n• Dates: [Start date] to [End date]\n• See it live: [Placement link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have a shop on UpSycle. support@upsyclemarket.com",
  },
  {
    id: "32",
    name: "Artist of the Week",
    subject: "You are UpSycle's Artist of the Week",
    preview: "",
    body: "Hi [First name],\n\nCongratulations. Our curators have chosen you as UpSycle's Artist of the Week for [Week dates].\n\n• Your feature: https://upsyclemarket.com/artist-of-the-week\n• You will also appear in our weekly letter and social spotlights.\n• Share the news: [Share link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you have a shop on UpSycle. support@upsyclemarket.com",
  },
  {
    id: "33",
    name: "Verification code",
    subject: "Your UpSycle verification code: [Code]",
    preview: "",
    body: "Hi [First name],\n\nWelcome to UpSycle Market. Your verification code is:\n\n[Code]\n\nIt expires in [Expiry minutes] minutes. If you did not request it, you can ignore this email.\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nUpSycle Market · support@upsyclemarket.com",
  },
  {
    id: "34",
    name: "Password reset code",
    subject: "Reset your UpSycle password",
    preview: "",
    body: "Hi [First name],\n\nUse this code to reset your password:\n\n[Code]\n\nIt expires in [Expiry minutes] minutes. Reset here: https://upsyclemarket.com/forgot-password/confirm\nIf you did not ask for this, ignore this email; your password stays the same.\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nUpSycle Market · support@upsyclemarket.com",
  },
  {
    id: "35",
    name: "Password changed",
    subject: "Your UpSycle password was changed",
    preview: "",
    body: "Hi [First name],\n\nYour UpSycle password was changed on [Date and time, Pacific Time].\n\nIf this was you, there is nothing more to do. If not, reset your password now and write to support@upsyclemarket.com.\n\nReset password: https://upsyclemarket.com/forgot-password\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nUpSycle Market · support@upsyclemarket.com",
  },
  {
    id: "36",
    name: "Newsletter welcome",
    subject: "Welcome to the UpSycle weekly letter",
    preview: "",
    body: "Hi there,\n\nThank you for joining the UpSycle weekly letter.\n\n• Every Monday: the artists featured on UpSycle that week.\n• Original work in jewelry, painting, photography, glass and woodworking.\n• Change or stop any time.\n\nExplore the collection: https://upsyclemarket.com/browse\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nSent from hello@upsyclemarket.com · UpSycle Market LLC, 3020 Alta Vista Dr., Fallbrook, CA 92028 · Unsubscribe: [Unsubscribe link] · Email preferences: [Email preferences link]",
  },
  {
    id: "37",
    name: "Contact form auto-reply",
    subject: "We received your message",
    preview: "",
    body: "Hi [First name],\n\nThank you for writing to UpSycle Market. A member of our team will reply within [Response time].\n\n• Your message: \"[Message excerpt]\"\n• Urgent order question? Include your order reference.\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nUpSycle Market · support@upsyclemarket.com",
  },
  {
    id: "38",
    name: "Freight quote requested (buyer copy)",
    subject: "Your freight quote request for [Piece title]",
    preview: "",
    body: "Hi [Buyer name],\n\nThank you for your interest in \"[Piece title]\". We have asked [Artist name] for a freight quote to ZIP [ZIP code].\n\n• The artist will reply to you by email with the quote.\n• Shipping is paid by the buyer and shown before you commit.\n\nView the piece: [Listing link]\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you requested a quote at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "39",
    name: "Return request received",
    subject: "We received your return request, [Order reference]",
    preview: "",
    body: "Hi [First name],\n\nWe received your return request for [Piece title] in order [Order reference].\n\n• Next step: [Return instructions, or \"we will email instructions within one business day\"]\n• Please keep the original packaging.\n• Our returns policy: https://upsyclemarket.com/returns\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you placed an order at upsyclemarket.com. support@upsyclemarket.com",
  },
  {
    id: "40",
    name: "Refund issued",
    subject: "Your refund of [Refund amount] is on its way",
    preview: "",
    body: "Hi [First name],\n\nA refund of [Refund amount] for [Piece title] in order [Order reference] has been issued to your card ending [Last 4].\n\n• Refunds usually appear within 5 to 10 business days, depending on your bank.\n• Questions? support@upsyclemarket.com\n\nWith appreciation, Victoria McSheehy, Founder, UpSycle Market\n\nYou are receiving this because you placed an order at upsyclemarket.com. support@upsyclemarket.com",
  },
];

