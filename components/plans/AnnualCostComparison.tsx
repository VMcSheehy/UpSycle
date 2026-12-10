import {
  costComparisonFor,
  type CostComparisonContent,
  type Segment,
} from "@/lib/cost-comparison";

function RichText({ segments, notePrefix }: { segments: Segment[]; notePrefix: string }) {
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === "notes") {
          return (
            <sup key={index} className="text-[0.65rem] whitespace-nowrap">
              {segment.ids.map((id) => (
                <a key={id} href={`#${notePrefix}-note-${id}`} className="text-[#D9A188] no-underline">
                  [{id}]
                </a>
              ))}
            </sup>
          );
        }
        if (segment.kind === "link") {
          return (
            <a
              key={index}
              href={segment.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D9A188] underline decoration-[#C78A6E] underline-offset-2"
            >
              {segment.label}
            </a>
          );
        }
        if (segment.strong) {
          return (
            <strong key={index} className="font-semibold text-[#FFFFFF]">
              {segment.text}
            </strong>
          );
        }
        return <span key={index}>{segment.text}</span>;
      })}
    </>
  );
}

function cellIsEmpty(segments: Segment[]): boolean {
  return segments.length === 0;
}

export default function AnnualCostComparison({ audience }: { audience: "artist" | "gallery" }) {
  const content = costComparisonFor(audience);
  return <CostComparisonView content={content} />;
}

export function CostComparisonView({ content }: { content: CostComparisonContent }) {
  const prefix = `${content.audience}-cost`;
  const headingId = `${prefix}-heading`;

  return (
    <section id={`${prefix}-comparison`} aria-labelledby={headingId} className="text-[#FFEBE4]">
      <p className="eyebrow">Annual cost</p>
      <h2
        id={headingId}
        className="font-serif text-[clamp(1.55rem,2.5vw,2.15rem)] font-normal leading-tight text-[#FFEBE4]"
      >
        {content.headline}
      </h2>
      <p className="mt-3 max-w-3xl text-[0.9rem] leading-relaxed text-[#ECB7A9]">{content.subhead}</p>

      {content.tableTitle ? (
        <h3 className="mt-8 font-serif text-[1.35rem] font-normal leading-tight text-[#FFEBE4]">
          {content.tableTitle}
        </h3>
      ) : null}

      <div className={content.tableTitle ? "mt-4" : "mt-8"}>
        <table className="block w-full border-collapse text-left text-[0.78rem] leading-snug md:table md:border md:border-[#C78A6E]">
          <caption className="sr-only">{content.tableTitle ?? content.headline}</caption>
          <thead className="hidden md:table-header-group">
            <tr>
              {content.columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="border-b border-[#C78A6E] bg-[#000000] px-3 py-3 align-top text-[0.62rem] font-semibold tracking-[0.14em] text-[#C78A6E] uppercase"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {content.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="mb-3 block border border-[#C78A6E] md:mb-0 md:table-row md:border-0 md:border-b md:border-[#C78A6E]"
              >
                {row.cells.map((cell, index) => {
                  const empty = cellIsEmpty(cell);
                  return (
                    <td
                      key={content.columns[index]}
                      className={`bg-[#000000] px-3 py-3 align-top md:table-cell ${
                        empty ? "hidden md:table-cell" : "block"
                      } ${index === 0 ? "md:w-[30%]" : index === 1 ? "md:w-[42%]" : "md:w-[28%]"}`}
                    >
                      {empty ? null : (
                        <span className="mb-1 block text-[0.6rem] font-semibold tracking-[0.14em] text-[#C78A6E] uppercase md:hidden">
                          {content.columns[index]}
                        </span>
                      )}
                      <RichText segments={cell} notePrefix={prefix} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {content.afterTable.map((paragraph, index) => (
        <p key={index} className="mt-5 max-w-3xl text-[0.84rem] leading-relaxed text-[#FFEBE4]">
          <RichText segments={paragraph} notePrefix={prefix} />
        </p>
      ))}

      {content.closing ? (
        <p className="mt-6 max-w-3xl font-serif text-[1.15rem] leading-snug text-[#FFEBE4] italic">
          {content.closing}
        </p>
      ) : null}
      {content.aside ? (
        <p className="mt-3 max-w-3xl text-[0.78rem] leading-relaxed text-[#D9A188] italic">{content.aside}</p>
      ) : null}

      <h3 className="eyebrow mt-8">Source notes</h3>
      {content.sourceLead.map((paragraph, index) => (
        <p key={index} className="mb-3 max-w-3xl text-[0.72rem] leading-relaxed text-[#ECB7A9]">
          <RichText segments={paragraph} notePrefix={prefix} />
        </p>
      ))}
      <ol className="max-w-3xl list-decimal space-y-3 pl-5 text-[0.72rem] leading-relaxed text-[#ECB7A9] marker:text-[#C78A6E]">
        {content.notes.map((note) => (
          <li key={note.n} id={`${prefix}-note-${note.n}`} value={note.n} className="scroll-mt-32">
            <span className="font-semibold text-[#FFEBE4]">{note.title}.</span>{" "}
            <RichText segments={note.segments} notePrefix={prefix} />
          </li>
        ))}
      </ol>
    </section>
  );
}
