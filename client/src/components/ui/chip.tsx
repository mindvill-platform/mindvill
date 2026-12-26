import type { ReactNode } from "react";
import { ClockIcon, DoneIcon, FailIcon, ProgressIcon, ReviewIcon, SentIcon, WarnIcon } from "@/components/dashboard/icons";

const TONES = {
  waiting: { icon: WarnIcon, look: "bg-chip-amber/12 text-chip-amber" },
  active: { icon: ProgressIcon, look: "bg-chip-blue/12 text-chip-blue" },
  sent: { icon: SentIcon, look: "bg-chip-violet/12 text-chip-violet" },
  review: { icon: ReviewIcon, look: "bg-chip-yellow/12 text-chip-yellow" },
  good: { icon: DoneIcon, look: "bg-chip-green/12 text-chip-green" },
  bad: { icon: FailIcon, look: "bg-chip-red/12 text-chip-red" },
  idle: { icon: ClockIcon, look: "bg-chip-grey/12 text-chip-grey" },
};
export type ChipTone = keyof typeof TONES;

/** A status: always a mark and a word, never colour alone */
export function Chip({ tone, children, className = "" }: { tone: ChipTone; children: ReactNode; className?: string }) {
  const { icon: Icon, look } = TONES[tone];
  return (
    <span className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-lg pl-1.5 pr-2 text-xs font-semibold ${look} ${className}`}>
      <Icon width={14} height={14} strokeWidth={2.2} className="shrink-0" />
      {children}
    </span>
  );
}
