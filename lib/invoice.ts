// Branded buyer invoice. Colors are the UpSycle palette only.
// The buyer service fee is its own line. This checkout does not charge that
// fee until it is stored on the order; the line is still printed.

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { formatPriceCents } from "@/lib/format";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/support-email";
import { CONCIERGE_FEE_LABEL } from "@/lib/trade-program";

export const INVOICE_BRAND_COLORS = [
  "#C78A6E",
  "#D9A188",
  "#ECB7A9",
  "#FFEBE4",
  "#FFFFFF",
  "#000000",
] as const;

export const UPSYCLE_BUSINESS = {
  name: "UpSycle Market LLC",
  line1: "3020 Alta Vista Dr.",
  city: "Fallbrook",
  state: "CA",
  postalCode: "92028",
  email: SUPPORT_EMAIL,
};

export interface InvoicePiece {
  title: string;
  artist: string;
  gallery?: string | null;
  priceCents: number;
}

export interface InvoiceAddress {
  name: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Invoice {
  invoiceNumber: string;
  orderNumber: string;
  issuedOn: string;
  buyerName: string;
  buyerEmail: string;
  shippingAddress: InvoiceAddress | null;
  pieces: InvoicePiece[];
  shippingCents: number;
  insuranceCents: number;
  buyerServiceFeeCents: number;
  conciergeFeeCents?: number;
  taxCents: number;
  totalCents: number;
  cardLast4: string | null;
}

const COLOR = {
  clay: rgb(199 / 255, 138 / 255, 110 / 255),
  sand: rgb(217 / 255, 161 / 255, 136 / 255),
  blush: rgb(236 / 255, 183 / 255, 169 / 255),
  mist: rgb(255 / 255, 235 / 255, 228 / 255),
  white: rgb(1, 1, 1),
  black: rgb(0, 0, 0),
};

export function invoiceNumberForOrder(orderId: string): string {
  return `INV-${orderId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function cardLast4FromPaymentMethod(paymentMethod: unknown): string | null {
  if (!paymentMethod || typeof paymentMethod !== "object") return null;
  const card = (paymentMethod as { card?: { last4?: unknown } | null }).card;
  if (!card || typeof card.last4 !== "string" || !/^\d{4}$/.test(card.last4)) return null;
  return card.last4;
}

export function paymentMethodLabel(cardLast4: string | null): string {
  return cardLast4 ? `Card ending ${cardLast4}` : "Card";
}

export function buildInvoice(input: Omit<Invoice, "totalCents"> & { totalCents?: number }): Invoice {
  const piecesCents = input.pieces.reduce((sum, piece) => sum + piece.priceCents, 0);
  const conciergeFeeCents = input.conciergeFeeCents ?? 0;
  const computed =
    piecesCents +
    input.shippingCents +
    input.insuranceCents +
    input.buyerServiceFeeCents +
    conciergeFeeCents +
    input.taxCents;
  return { ...input, conciergeFeeCents, totalCents: input.totalCents ?? computed };
}

export function invoiceSummaryRows(invoice: Invoice): Array<[string, string]> {
  const concierge =
    (invoice.conciergeFeeCents ?? 0) > 0
      ? ([[CONCIERGE_FEE_LABEL, formatPriceCents(invoice.conciergeFeeCents ?? 0)]] as Array<[string, string]>)
      : [];
  return [
    ...concierge,
    ["Shipping", formatPriceCents(invoice.shippingCents)],
    ["Insurance", formatPriceCents(invoice.insuranceCents)],
    ["Buyer service fee", formatPriceCents(invoice.buyerServiceFeeCents)],
    ["Tax", formatPriceCents(invoice.taxCents)],
    ["Total", formatPriceCents(invoice.totalCents)],
    ["Payment method", paymentMethodLabel(invoice.cardLast4)],
  ];
}

export function invoiceBalances(invoice: Invoice): boolean {
  const pieces = invoice.pieces.reduce((sum, piece) => sum + piece.priceCents, 0);
  return (
    pieces +
      invoice.shippingCents +
      invoice.insuranceCents +
      invoice.buyerServiceFeeCents +
      (invoice.conciergeFeeCents ?? 0) +
      invoice.taxCents ===
    invoice.totalCents
  );
}

export async function renderInvoicePdf(invoice: Invoice, logoPng: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(logoPng);

  page.drawRectangle({ x: 0, y: 724, width: 612, height: 68, color: COLOR.clay });
  const logoHeight = 48;
  const logoWidth = (logo.width / logo.height) * logoHeight;
  page.drawImage(logo, { x: 36, y: 734, width: logoWidth, height: logoHeight });
  page.drawText("INVOICE", { x: 430, y: 752, size: 22, font: bold, color: COLOR.white });

  let y = 700;
  y = drawText(page, UPSYCLE_BUSINESS.name, 36, y, 11, bold);
  y = drawText(page, UPSYCLE_BUSINESS.line1, 36, y, 9, font);
  y = drawText(
    page,
    `${UPSYCLE_BUSINESS.city}, ${UPSYCLE_BUSINESS.state} ${UPSYCLE_BUSINESS.postalCode}`,
    36,
    y,
    9,
    font,
  );
  y = drawText(page, SUPPORT_PHONE, 36, y, 9, font);
  y = drawText(page, UPSYCLE_BUSINESS.email, 36, y, 9, font);
  y -= 8;

  page.drawRectangle({ x: 36, y: y - 78, width: 250, height: 86, color: COLOR.mist });
  page.drawRectangle({ x: 310, y: y - 78, width: 266, height: 86, color: COLOR.mist });
  drawText(page, "Bill to", 48, y - 8, 9, bold, COLOR.clay);
  drawText(page, invoice.buyerName, 48, y - 24, 10, font);
  drawText(page, invoice.buyerEmail, 48, y - 38, 9, font);
  drawText(page, "Ship to", 322, y - 8, 9, bold, COLOR.clay);
  const ship = invoice.shippingAddress;
  if (ship) {
    drawText(page, ship.name, 322, y - 24, 10, font);
    drawText(page, ship.line2 ? `${ship.line1}, ${ship.line2}` : ship.line1, 322, y - 38, 9, font);
    drawText(page, `${ship.city}, ${ship.state} ${ship.postalCode}`, 322, y - 52, 9, font);
    drawText(page, ship.country, 322, y - 66, 9, font);
  } else {
    drawText(page, "Local pickup", 322, y - 24, 10, font);
  }

  y -= 104;
  drawText(page, `Invoice ${invoice.invoiceNumber}`, 36, y, 11, bold);
  drawText(page, `Date ${invoice.issuedOn}`, 250, y, 10, font);
  y = drawText(page, `Order ${invoice.orderNumber}`, 36, y, 10, font);
  y -= 8;

  page.drawRectangle({ x: 36, y: y - 18, width: 540, height: 22, color: COLOR.blush });
  drawText(page, "Piece", 44, y - 4, 9, bold);
  drawText(page, "Artist", 280, y - 4, 9, bold);
  drawText(page, "Price", 490, y - 4, 9, bold);
  y -= 36;

  for (const piece of invoice.pieces) {
    drawText(page, clip(piece.title, 32), 44, y, 9, font);
    drawText(page, clip(piece.artist, 22), 250, y, 9, font);
    drawText(page, formatPriceCents(piece.priceCents), 470, y, 9, font);
    if (piece.gallery) {
      y -= 12;
      drawText(page, clip(`Represented by ${piece.gallery}`, 36), 250, y, 8, font);
    }
    y -= 16;
  }

  y -= 8;
  const summary = invoiceSummaryRows(invoice);
  for (const [label, amount] of summary) {
    if (label === "Total" || label === "Payment method") continue;
    drawText(page, label, 360, y, 10, font);
    drawText(page, amount, 490, y, 10, font);
    y -= 16;
  }
  const total = summary.find(([label]) => label === "Total")?.[1] ?? formatPriceCents(invoice.totalCents);
  const payment = summary.find(([label]) => label === "Payment method")?.[1] ?? paymentMethodLabel(invoice.cardLast4);
  page.drawRectangle({ x: 350, y: y - 6, width: 226, height: 24, color: COLOR.sand });
  drawText(page, "Total", 360, y, 12, bold);
  drawText(page, total, 470, y, 12, bold, COLOR.black);
  y -= 28;
  drawText(page, `Payment method ${payment}`, 36, y, 10, font);

  page.drawRectangle({ x: 0, y: 0, width: 612, height: 28, color: COLOR.clay });
  page.drawText("UpSycle Market", {
    x: 36,
    y: 10,
    size: 9,
    font,
    color: COLOR.white,
  });

  return doc.save({ useObjectStreams: false });
}

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  size: number,
  font: PDFFont,
  color = COLOR.black,
): number {
  page.drawText(text, { x, y, size, font, color });
  return y - size - 4;
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 3)}...`;
}
