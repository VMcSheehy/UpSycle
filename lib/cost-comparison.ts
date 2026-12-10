// Approved annual cost comparison for the artist and gallery plans pages.
// Figures checked December 10, 2026. Link text is a readable name. A source
// whose title uses a banned word is given a neutral label.

export type Segment =
  | { kind: "text"; text: string; strong?: boolean }
  | { kind: "link"; label: string; href: string }
  | { kind: "notes"; ids: number[] };

export interface CostNote {
  n: number;
  title: string;
  segments: Segment[];
}

export interface CostRow {
  cells: Segment[][];
}

export interface CostComparisonContent {
  audience: "artist" | "gallery";
  headline: string;
  subhead: string;
  tableTitle: string | null;
  columns: [string, string, string];
  rows: CostRow[];
  afterTable: Segment[][];
  closing: string | null;
  aside: string | null;
  sourceLead: Segment[][];
  notes: CostNote[];
}

const text = (value: string, strong = false): Segment =>
  strong ? { kind: "text", text: value, strong: true } : { kind: "text", text: value };

const link = (label: string, href: string): Segment => ({ kind: "link", label, href });

const notes = (...ids: number[]): Segment => ({ kind: "notes", ids });

const FEES_CHANGE: Segment[] = [
  text(
    "Fees change every season. Each figure is the latest published at the time of checking, and ranges are shown as ranges.",
  ),
];

const FAIR_METHOD: Segment[] = [
  text("How the annual art fair totals are built.", true),
  text(
    " The low case is 4 shows, the typical case 6 and the high case 8. Booth and application fees come from the shows below. Travel uses the IRS business mileage rate of 76 cents a mile (July to December 2026) and the federal standard lodging rate of $113 a night and $68 a day for meals; the low case uses $30 a day for meals. Mileage and nights are our assumptions: 300, 600 and 1,200 miles round trip, and 2, 3 and 4 nights. Insurance uses ACT's $49 per event, then its yearly plan at $24.25 and $33.42 a month. Application fees for shows an artist is not accepted into are not counted, so the real total can be higher. One-time setup is not in the annual total: about $300 to $800 for a starter booth, or roughly $3,800 to $5,100 for a professional panel booth and tent.",
  ),
];

const SHARED_NOTES: CostNote[] = [
  {
    n: 1,
    title: "Booth and application fees",
    segments: [
      link("Bayou City Art Festival", "https://conta.cc/4rig94N"),
      text(" Downtown 2026: $525 booth, $50 jury fee. Ann Arbor Street Art Fair 2027: $725 booth, $45 to $65 application. "),
      link("Coconut Grove Arts Festival", "https://www.zapplication.org/event-info.php?ID=14788"),
      text(" 2027: $875 booth, $40 application. "),
      link("Cherry Creek Arts Festival", "https://rinoartdistrict.org/do/call-for-artists-cherry-creek-arts-festival"),
      text(" 2027: $900 row or $1,100 corner, $45 early or $55 regular application. "),
      link("Smithsonian juried show", "https://www.artfairinsiders.com/profiles/blogs/call-for-artists-smithsonian-craft-show-1"),
      text(" 2026: from $1,605 booth, $50 application. "),
      link("Des Moines Arts Festival", "https://www.desmoinesartsfestival.org/artistboothpaymentsplash"),
      text(" 2026 portal: $634 single booth. "),
      link("Austin Gallery, Art Fair Booth Guide", "https://www.austingallery.org/blog/art-fair-booth-guide"),
      text(", Nov 25, 2026."),
    ],
  },
  {
    n: 2,
    title: "Travel, insurance and setup",
    segments: [
      link("IRS mileage rate", "https://www.irs.gov/tax-professionals/standard-mileage-rates"),
      text(" · "),
      link(
        "GSA FY2027 per diem",
        "https://www.gsa.gov/policy-regulations/regulations/federal-travel-regulation/ftr-and-related-files/gsa-per-diem-bulletin-ftr-2701",
      ),
      text(" · "),
      link("ACT fair insurance", "https://www.actinsurance.com/fair-insurance"),
      text(" · "),
      link("ProPanels 10 x 10 booths", "https://www.propanels.com/product-category/30-knock-down-booths/"),
      text(", $1,995 to $3,336 · Starter setup $300 to $800 and meals $20 to $40 a day, "),
      link("VendorsMap booth cost guide", "https://vendorsmap.com/blog/what-a-craft-fair-booth-really-costs-2026"),
      text(" · A "),
      link(
        "used professional tent",
        "https://www.craigslist.org/view/d/orono-flourish-trimline-art-craft-show/8EbYMRN6AH8pLJafsQ1zD7",
      ),
      text(" was listed at $1,800."),
    ],
  },
  {
    n: 3,
    title: "Gallery commission",
    segments: [
      text("Most commercial galleries take 40% to 60%, and 50% is the common split. "),
      link("Gallery commission rates", "https://artgallerymanagement.com/art-gallery-commission-percentage"),
      text(" · "),
      link("Art consignment percentage", "https://www.joinsidestore.com/blog/art-consignment-percentage"),
    ],
  },
  {
    n: 4,
    title: "What commission costs",
    segments: [
      text(
        "Our arithmetic: 40% to 60% of $10,000 is $4,000 to $6,000; of $25,000, $10,000 to $15,000; of $50,000, $20,000 to $30,000.",
      ),
    ],
  },
  {
    n: 5,
    title: "Co-op galleries",
    segments: [
      link("Westerly Arts", "https://westerlyarts.com/join-as-an-artist/"),
      text(", $280 a year and one 4-hour shift a month · "),
      link("Pacific Artists' Co-op", "http://www.pacificartco-op.com/new-artist-information.html"),
      text(", $150 joining fee, $60 a month, 12% commission, 3 days a month · "),
      link("Juneau Artists Gallery", "https://www.juneauartistsgallery.org/join"),
      text(", $250 joining fee, $250 a month, 10% commission, 10 to 25 hours a month · "),
      link("Images Gallery, Kansas City", "https://www.imagesgallery.org/call-for-artists"),
      text(", $105 a month or $105 to $180 a quarter, 30% to 40% commission (information current as of September 2025)."),
    ],
  },
  {
    n: 6,
    title: "Pay-to-show spaces",
    segments: [
      link(
        "Pay-to-show spaces",
        "https://poetictiger.com/pay-to-play-vanity-galleries-vs-traditional-contemporary-galleries-understanding-the-difference/",
      ),
      text(": wall rental from about $200 a month, and about $4,000 for a two-week solo show in a New York gallery · "),
      link("Gallery agreements", "https://www.artsyshark.com/2026/10/28/the-artists-guide-to-gallery-agreements/"),
      text(": framing and shipping are usually the artist's cost · "),
      link("Custom framing cost", "https://www.austingallery.org/blog/custom-framing-cost"),
      text(": $75 to $250 for a 16 x 20 and $127 to $430 for a 24 x 36."),
    ],
  },
  {
    n: 7,
    title: "UpSycle plans",
    segments: [text("Annual price is ten times the monthly price. Buyers pay a separate buyer fee.")],
  },
  {
    n: 8,
    title: "One of a Kind Show, Chicago, December 2026",
    segments: [
      text("$2,675 booth, $40 application. "),
      link("One of a Kind Show, Chicago", "https://www.artfairinsiders.com/profiles/blogs/call-for-artists-holiday-one-of-a-kind"),
    ],
  },
  {
    n: 9,
    title: "Art-A-Fair, Laguna Beach",
    segments: [
      text("20% commission, booths $1,170 to $2,650, $55 application. "),
      link("Art-A-Fair, Laguna Beach", "https://www.searchlaguna.com/for-artists/"),
    ],
  },
  {
    n: 10,
    title: "La Quinta Art Celebration ENCORE 2026",
    segments: [
      text("20% of sales, booth from $400, $50 application. "),
      link(
        "La Quinta Art Celebration ENCORE",
        "https://www.artfairinsiders.com/profiles/blogs/call-for-artists-6th-annual-la-quinta-art-celebration-encore-2026",
      ),
    ],
  },
  {
    n: 11,
    title: "Dealer costs",
    segments: [
      text(
        "Art Basel and UBS Art Market Report 2026, as summarized by Markowicz Fine Art. The report's figure covers dealers' total operations, not only fairs. ",
      ),
      link(
        "Markowicz Fine Art summary",
        "https://markowiczfineart.com/blog/580-are-art-fairs-worth-it-pros-cons-galleries-artists",
      ),
    ],
  },
];

function notesByNumber(numbers: number[]): CostNote[] {
  return numbers.map((n) => {
    const note = SHARED_NOTES.find((item) => item.n === n);
    if (!note) throw new Error(`Missing cost note ${n}`);
    return note;
  });
}

export const ARTIST_COST_COMPARISON: CostComparisonContent = {
  audience: "artist",
  headline: "The art world charges to be seen. We don't take a share.",
  subhead:
    "Most independent artists spend thousands each year on juried art fairs and gallery placement. An UpSycle membership costs a fraction of that, and we never take a commission on your sales.",
  tableTitle: "What artists already spend each year",
  columns: ["Where you show", "What it typically costs each year", "What you pay UpSycle"],
  rows: [
    {
      cells: [
        [text("Juried art fairs", true), text(", 4 to 8 shows")],
        [
          text("$4,700 to $24,800", true),
          text(", typically about "),
          text("$11,100", true),
          text(", plus one-time booth setup "),
          notes(1, 2),
        ],
        [],
      ],
    },
    {
      cells: [
        [text("Local gallery on consignment", true)],
        [
          text("40% to 60%", true),
          text(" of every sale: "),
          text("$5,000", true),
          text(" on $10,000 in sales, "),
          text("$12,500", true),
          text(" on $25,000, "),
          text("$25,000", true),
          text(" on $50,000 at the usual 50% "),
          notes(3, 4),
        ],
        [],
      ],
    },
    {
      cells: [
        [text("Co-op or pay-to-show space", true)],
        [
          text("Co-op dues of "),
          text("$280 to $3,000", true),
          text(", a share of sales of "),
          text("0% to 40%", true),
          text(", and about "),
          text("4 to 25 volunteer hours a month", true),
          text(". Rented walls run from about "),
          text("$200 a month", true),
          text(" "),
          notes(5, 6),
        ],
        [],
      ],
    },
    {
      cells: [
        [text("UpSycle Market", true)],
        [text("No seller commission, no booth, no gallery hours", true)],
        [
          text("Artist $149.90", true),
          text(", "),
          text("Featured Artist $249.90", true),
          text(", "),
          text("Top Artist $399.90", true),
          text(" a year "),
          notes(7),
        ],
      ],
    },
  ],
  afterTable: [
    [
      text("Do artists have to pay to be in a local gallery?", true),
      text(
        " Not at a commercial gallery. It pays its costs from commission alone, usually 40% to 60% of the sale. Co-op galleries ask for dues and volunteer time, and pay-to-show spaces charge a fee to hang your work ",
      ),
      notes(3, 5, 6),
      text("."),
    ],
  ],
  closing: "Keep the fairs and galleries that earn their place. Let UpSycle carry the rest of the year, at a cost you can plan around.",
  aside:
    "Annual plans are ten times the monthly price. Buyers pay a separate buyer fee, so sellers keep the full price of every work.",
  sourceLead: [FEES_CHANGE, FAIR_METHOD],
  notes: notesByNumber([1, 2, 3, 4, 5, 6, 7]),
};

export const GALLERY_COST_COMPARISON: CostComparisonContent = {
  audience: "gallery",
  headline: "One weekend at a fair can cost more than a year with us.",
  subhead:
    "A single booth at a premium indoor fair runs about $2,700. UpSycle gives your whole gallery a year of collector reach, with no commission on your artists' sales.",
  tableTitle: null,
  columns: ["Cost to show collectors", "Typical figure", "UpSycle"],
  rows: [
    {
      cells: [
        [text("One booth at a premium indoor fair", true)],
        [text("$2,675", true), text(" booth plus a $40 application for one December weekend "), notes(8)],
        [text("Showcase, $2,990 a year", true), text(", for 16 to 30 artists")],
      ],
    },
    {
      cells: [
        [text("A fair commission model", true)],
        [
          text("20% of sales", true),
          text(" at some fairs, for example Art-A-Fair and La Quinta Art Celebration ENCORE "),
          notes(9, 10),
        ],
        [text("0% seller commission", true), text(" on every plan")],
      ],
    },
    {
      cells: [
        [text("Fairs across a dealer's budget", true)],
        [
          text("Booth and exhibiting costs were "),
          text("15%", true),
          text(" of dealers' total spending in 2025, and fairs produced "),
          text("35%", true),
          text(" of their sales "),
          notes(11),
        ],
        [
          text("Studio $790", true),
          text(", "),
          text("Collective $1,490", true),
          text(", "),
          text("Showcase $2,990", true),
          text(" a year "),
          notes(7),
        ],
      ],
    },
  ],
  afterTable: [],
  closing:
    "Studio suits 2 to 5 artists, Collective 6 to 15, and Showcase 16 to 30. Enterprise starts at $2,990 a year plus $80 per artist past 30.",
  aside: null,
  sourceLead: [FEES_CHANGE],
  notes: notesByNumber([7, 8, 9, 10, 11]),
};

export function costComparisonFor(audience: "artist" | "gallery"): CostComparisonContent {
  return audience === "artist" ? ARTIST_COST_COMPARISON : GALLERY_COST_COMPARISON;
}

function walkSegments(segments: Segment[], visit: (segment: Segment) => void) {
  for (const segment of segments) visit(segment);
}

export function comparisonSegments(content: CostComparisonContent): Segment[] {
  const segments: Segment[] = [];
  const push = (group: Segment[]) => walkSegments(group, (segment) => segments.push(segment));
  for (const row of content.rows) {
    for (const cell of row.cells) push(cell);
  }
  for (const paragraph of content.afterTable) push(paragraph);
  for (const paragraph of content.sourceLead) push(paragraph);
  for (const note of content.notes) push(note.segments);
  return segments;
}

export function visibleComparisonText(content: CostComparisonContent): string {
  const parts = [content.headline, content.subhead, content.tableTitle ?? "", ...content.columns];
  if (content.closing) parts.push(content.closing);
  if (content.aside) parts.push(content.aside);
  for (const note of content.notes) parts.push(String(note.n), note.title);
  for (const segment of comparisonSegments(content)) {
    if (segment.kind === "text") parts.push(segment.text);
    else if (segment.kind === "link") parts.push(segment.label);
    else parts.push(segment.ids.map((id) => `[${id}]`).join(""));
  }
  return parts.join(" ");
}

export function comparisonLinks(content: CostComparisonContent): { label: string; href: string }[] {
  const links: { label: string; href: string }[] = [];
  for (const segment of comparisonSegments(content)) {
    if (segment.kind === "link") links.push({ label: segment.label, href: segment.href });
  }
  return links;
}

export function citedNoteNumbers(content: CostComparisonContent): number[] {
  const ids = new Set<number>();
  for (const segment of comparisonSegments(content)) {
    if (segment.kind === "notes") segment.ids.forEach((id) => ids.add(id));
  }
  return [...ids].sort((a, b) => a - b);
}
