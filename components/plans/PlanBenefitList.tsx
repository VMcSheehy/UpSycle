import { SOCIAL_FEATURES_NOTE, type PlanCardCopy } from "@/lib/plan-benefits";

export default function PlanBenefitList({ card }: { card: PlanCardCopy }) {
  return (
    <ul className="mt-4 mb-5 flex list-none flex-col gap-2">
      {card.bullets.map((item) => (
        <li
          key={item}
          className="relative pl-4 text-left text-[0.78rem] leading-snug text-[#FFEBE4] before:absolute before:top-[0.45em] before:left-0 before:h-[7px] before:w-[7px] before:bg-[#C78A6E]"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

export function SocialFeaturesNote() {
  return <p className="mt-4 text-[0.72rem] leading-relaxed text-[#D9A188]">{SOCIAL_FEATURES_NOTE}</p>;
}
