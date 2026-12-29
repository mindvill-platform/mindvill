import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import {
  ArrowIcon,
  ChatIcon,
  CalendarIcon,
  CrownIcon,
  DownloadIcon,
  LayersIcon,
  PlayIcon,
  TicketIcon,
  TruckIcon,
} from "@/components/dashboard/icons";

type ProductType = {
  id: string;
  name: string;
  blurb: string;
  examples: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  available: boolean;
  /** Part of the Pro plan */
  pro?: boolean;
};

// Files, services and courses can be sold today. The rest are shown so creators can see where
// Mindvill is going, but they can't be picked yet.
export const PRODUCT_TYPES: ProductType[] = [
  {
    id: "digital",
    name: "Digital product",
    blurb: "Files people download straight after paying.",
    examples: "Templates, music, software, photos, guides, spreadsheets",
    icon: DownloadIcon,
    available: true,
  },
  {
    id: "service",
    name: "Service",
    blurb: "Work you do for someone. They pay first, then you get started.",
    examples: "Design, photography, writing, consulting, lessons, repairs",
    icon: ChatIcon,
    available: true,
  },
  {
    id: "course",
    name: "Online course",
    blurb: "Lessons with text, video and quizzes, taken at the student’s pace.",
    examples: "Video classes, skill bootcamps, exam prep",
    icon: PlayIcon,
    available: true,
    pro: true,
  },
  {
    id: "membership",
    name: "Membership",
    blurb: "Charge monthly for ongoing access to you and your content.",
    examples: "Private WhatsApp or Telegram groups, communities",
    icon: CrownIcon,
    available: false,
  },
  {
    id: "event",
    name: "Event ticket",
    blurb: "Sell seats to something happening on a date.",
    examples: "Workshops, webinars, meetups, hangouts",
    icon: TicketIcon,
    available: false,
  },
  {
    id: "booking",
    name: "Booking calendar",
    blurb: "Let people pick a time as they pay.",
    examples: "Studio sessions, consultations, classes",
    icon: CalendarIcon,
    available: false,
  },
  {
    id: "physical",
    name: "Physical product",
    blurb: "Sell things you ship or deliver.",
    examples: "Clothes, skincare, art, fabric",
    icon: TruckIcon,
    available: false,
  },
  {
    id: "bundle",
    name: "Bundle",
    blurb: "Group a few products together at one price.",
    examples: "A template pack and a review call, starter kits",
    icon: LayersIcon,
    available: false,
  },
];

export function TypePicker() {
  return (
    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
      {PRODUCT_TYPES.map((type) => (
        <li key={type.id}>{type.available ? <AvailableCard type={type} /> : <ComingSoonCard type={type} />}</li>
      ))}
    </ul>
  );
}

function CardBody({ type, dim }: { type: ProductType; dim?: boolean }) {
  const Icon = type.icon;
  return (
    <>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          dim ? "bg-sand/60 text-dust" : "bg-accent/10 text-accent"
        }`}
      >
        <Icon width={22} height={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`font-semibold ${dim ? "text-ink/60" : "text-ink"}`}>{type.name}</span>
          {type.pro && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">Pro</span>}
          {dim && (
            <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-accent">
              Coming soon
            </span>
          )}
        </span>
        <span className={`mt-1 block text-sm leading-snug ${dim ? "text-dust/80" : "text-dust"}`}>{type.blurb}</span>
        <span className={`mt-2 block text-xs ${dim ? "text-dust/60" : "text-dust/90"}`}>{type.examples}</span>
      </span>
    </>
  );
}

function AvailableCard({ type }: { type: ProductType }) {
  return (
    <Link
      href={`/dashboard/products/new?type=${type.id}`}
      className="group flex h-full items-start gap-4 rounded-2xl border border-sand bg-paper p-5 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <CardBody type={type} />
      <ArrowIcon className="mt-3 shrink-0 text-dust transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
    </Link>
  );
}

function ComingSoonCard({ type }: { type: ProductType }) {
  return (
    <div
      aria-disabled="true"
      className="flex h-full cursor-not-allowed items-start gap-4 rounded-2xl border border-dashed border-sand bg-paper/50 p-5"
    >
      <CardBody type={type} dim />
    </div>
  );
}
