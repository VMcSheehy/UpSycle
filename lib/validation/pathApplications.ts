import { isArtFormId, isTradeProjectType } from "@/lib/art-forms";
import { galleryPlanBandMessage, isGalleryPlanId, planFitsArtistCount, rosterFitsPlan } from "@/lib/gallery-plans";
import { GALLERY_ORIGINAL_WORK_REQUIRED } from "@/lib/original-work";
import { isValidEmail, isValidUrl } from "@/lib/validation/sellerSignup";

export interface GalleryApplicationInput {
  galleryName?: string;
  legalEntity?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  websiteUrl?: string;
  instagramUrl?: string;
  yearsOperating?: number;
  artistCount?: number;
  mediums?: string[];
  roster?: Array<{ name?: string; email?: string; links?: string[] }>;
  consignmentConfirmed?: boolean;
  plan?: string;
  billingInterval?: string;
  foundingClaim?: boolean;
  acceptedTerms?: boolean;
  tradeDisclosureAcknowledged?: boolean;
  originalWorkAttested?: boolean;
  samplePhotoUrls?: string[];
}

export function validateGalleryApplication(input: GalleryApplicationInput): string[] {
  const errors: string[] = [];
  if (!input.galleryName?.trim()) errors.push("Gallery name is required.");
  if (!input.legalEntity?.trim()) errors.push("Legal entity is required.");
  if (!input.line1?.trim() || !input.city?.trim() || !input.state?.trim() || !input.postalCode?.trim()) {
    errors.push("A complete gallery address is required.");
  }
  if (!input.websiteUrl || !isValidUrl(input.websiteUrl)) errors.push("A valid gallery website is required.");
  if (!input.instagramUrl || !isValidUrl(input.instagramUrl)) errors.push("A valid Instagram link is required.");
  if (!Number.isInteger(input.yearsOperating) || (input.yearsOperating ?? 0) < 0) {
    errors.push("Years operating must be a whole number.");
  }
  if (!Number.isInteger(input.artistCount) || (input.artistCount ?? 0) < 2) {
    errors.push("Tell us how many artists you represent. Gallery plans start at 2.");
  }
  const mediums = (input.mediums ?? []).filter((medium) => isArtFormId(medium));
  if (mediums.length === 0) errors.push("Choose at least one medium.");
  const roster = input.roster ?? [];
  if (roster.length === 0 || roster.some((artist) => !artist.name?.trim())) {
    errors.push("List each artist by name.");
  }
  if (roster.some((artist) => artist.email && !isValidEmail(artist.email))) {
    errors.push("An artist email is not valid.");
  }
  if (input.consignmentConfirmed !== true) errors.push("Confirm that you hold a consignment agreement with each artist.");
  if (!isGalleryPlanId(input.plan)) errors.push("Choose a gallery plan.");
  else if (Number.isInteger(input.artistCount) && !planFitsArtistCount(input.plan, input.artistCount ?? 0)) {
    errors.push(galleryPlanBandMessage(input.plan));
  }
  const namedArtists = (input.roster ?? []).filter((artist) => artist.name?.trim()).length;
  if (isGalleryPlanId(input.plan) && namedArtists > 0 && !rosterFitsPlan(input.plan, namedArtists)) {
    errors.push(`The roster has ${namedArtists} artists. ${galleryPlanBandMessage(input.plan)}`);
  }
  if (input.billingInterval !== "month" && input.billingInterval !== "year") {
    errors.push("Choose monthly or annual billing.");
  }
  if (input.acceptedTerms !== true) errors.push("Please accept the Terms, Gallery Agreement, and Privacy Policy.");
  if (input.tradeDisclosureAcknowledged !== true) {
    errors.push("Please acknowledge selling to the trade before you apply.");
  }
  if (input.originalWorkAttested !== true) errors.push(GALLERY_ORIGINAL_WORK_REQUIRED);
  const photos = (input.samplePhotoUrls ?? []).filter((url) => url.trim());
  if (photos.length !== 5) errors.push("Exactly 5 representative photographs are required.");
  else if (photos.some((url) => !isValidUrl(url))) errors.push("One or more photographs failed to upload.");
  return errors;
}

export interface TradeApplicationInput {
  firmName?: string;
  websiteUrl?: string;
  roleTitle?: string;
  yearsInPractice?: number;
  city?: string;
  state?: string;
  serviceArea?: string;
  projectTypes?: string[];
  typicalBudget?: string;
  memberships?: string;
  resaleCertificateUrl?: string;
  acceptedTerms?: boolean;
}

export function validateTradeApplication(input: TradeApplicationInput): string[] {
  const errors: string[] = [];
  if (!input.firmName?.trim()) errors.push("Firm name is required.");
  if (!input.websiteUrl || !isValidUrl(input.websiteUrl)) errors.push("A firm website or portfolio link is required.");
  if (!input.roleTitle?.trim()) errors.push("Your role is required.");
  if (!Number.isInteger(input.yearsInPractice) || (input.yearsInPractice ?? 0) < 0) {
    errors.push("Years in practice must be a whole number.");
  }
  if (!input.city?.trim() || !input.state?.trim() || !input.serviceArea?.trim()) {
    errors.push("City, state, and service area are required.");
  }
  const projects = (input.projectTypes ?? []).filter((type) => isTradeProjectType(type));
  if (projects.length === 0) errors.push("Choose at least one project type.");
  if (input.resaleCertificateUrl && !isValidUrl(input.resaleCertificateUrl)) {
    errors.push("The resale certificate upload is not a valid file.");
  }
  if (input.acceptedTerms !== true) errors.push("Please accept the Terms, Trade Terms, and Privacy Policy.");
  return errors;
}
