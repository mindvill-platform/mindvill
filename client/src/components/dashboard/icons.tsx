// One small, consistent icon set: 24px grid, 1.75 stroke, round joins.
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (props: P) => ({
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  ...props,
});

export const RefreshIcon = (p: P) => (
  <svg {...base(p)}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9" /><path d="M19.5 4.5V9H15" /></svg>
);
export const ChevronIcon = (p: P) => (
  <svg {...base(p)}><path d="m7 10 5 5 5-5" /></svg>
);
export const SunIcon = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>
);
export const MoonIcon = (p: P) => (
  <svg {...base(p)}><path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z" /></svg>
);
export const PhoneIcon = (p: P) => (
  <svg {...base(p)}><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></svg>
);
export const HomeIcon = (p: P) => (
  <svg {...base(p)}><path d="M3.5 10.5 12 4l8.5 6.5" /><path d="M5.5 9v10.5h13V9" /><path d="M10 19.5v-5h4v5" /></svg>
);
export const SparkIcon = (p: P) => (
  <svg {...base(p)}><path d="M11 4.5 12.7 10 18 11.7l-5.3 1.8L11 19l-1.7-5.5L4 11.7 9.3 10z" /><path d="M18.5 4v4M16.5 6h4" /></svg>
);
export const BoxIcon = (p: P) => (
  <svg {...base(p)}><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z" /><path d="M3.5 7.5 12 11.5l8.5-4" /><path d="M12 11.5v9" /></svg>
);
export const ChartIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 19.5h16" /><path d="M7 16v-4" /><path d="M12 16V7" /><path d="M17 16v-6.5" /></svg>
);
export const WalletIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><rect x="4" y="8" width="16" height="11" rx="2.5" /><path d="M16 13.5h.01" strokeWidth={2.5} /></svg>
);
export const StoreIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 9.5 5.5 4.5h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 11.5v8h13v-8" /></svg>
);
export const DotsIcon = (p: P) => (
  <svg {...base(p)}><circle cx="5.5" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18.5" cy="12" r="1" fill="currentColor" /></svg>
);
export const EyeIcon = (p: P) => (
  <svg {...base(p)}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const EyeOffIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 4l16 16" /><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.5 7.3A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
);
export const CopyIcon = (p: P) => (
  <svg {...base(p)}><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5" /></svg>
);
export const CloseIcon = (p: P) => (
  <svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const CheckIcon = (p: P) => (
  <svg {...base(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const LockIcon = (p: P) => (
  <svg {...base(p)}><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
);
export const ShareIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 15V4" /><path d="m7.5 8 4.5-4.5L16.5 8" /><path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" /></svg>
);
export const DownloadIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 19.5h14" /></svg>
);
export const ArrowIcon = (p: P) => (
  <svg {...base(p)}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
);
export const LogoutIcon = (p: P) => (
  <svg {...base(p)}><path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" /><path d="M10 12h10" /><path d="m16.5 8.5 3.5 3.5-3.5 3.5" /></svg>
);
export const WhatsAppIcon = (p: P) => (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M12.04 2.5a9.45 9.45 0 0 0-8.1 14.3L2.5 21.5l4.84-1.4A9.46 9.46 0 1 0 12.04 2.5Zm0 17.2a7.74 7.74 0 0 1-3.95-1.08l-.28-.17-2.87.83.84-2.8-.19-.29a7.75 7.75 0 1 1 6.45 3.51Zm4.25-5.8c-.23-.12-1.38-.68-1.6-.76-.21-.08-.37-.12-.53.12-.15.23-.6.76-.74.92-.14.15-.27.17-.5.06a6.3 6.3 0 0 1-3.13-2.74c-.24-.4.24-.38.68-1.25.07-.16.04-.29-.02-.41-.06-.12-.53-1.27-.72-1.74-.19-.46-.38-.39-.53-.4h-.45a.86.86 0 0 0-.62.29 2.6 2.6 0 0 0-.81 1.94 4.53 4.53 0 0 0 .95 2.4 10.36 10.36 0 0 0 3.96 3.5c1.47.64 2.05.69 2.78.58.45-.07 1.38-.56 1.57-1.11.2-.55.2-1.02.14-1.12-.06-.1-.21-.16-.44-.27Z" />
  </svg>
);
export const XIcon = (p: P) => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M17.75 3h3.07l-6.71 7.67L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.18-8.2L2 3h6.34l4.37 5.78L17.75 3Zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44Z" />
  </svg>
);
export const PlayIcon = (p: P) => (
  <svg {...base(p)}><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="m10.5 9.5 4 2.5-4 2.5z" /></svg>
);
export const CrownIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 17.5 3.5 8l5 4 3.5-6 3.5 6 5-4-.5 9.5z" /><path d="M4.5 20h15" /></svg>
);
export const TicketIcon = (p: P) => (
  <svg {...base(p)}><path d="M3.5 9.5v-2h17v2a2.5 2.5 0 0 0 0 5v2h-17v-2a2.5 2.5 0 0 0 0-5Z" /><path d="M14 7.5v9" strokeDasharray="1.5 2" /></svg>
);
export const CalendarIcon = (p: P) => (
  <svg {...base(p)}><rect x="4" y="5.5" width="16" height="14" rx="2.5" /><path d="M4 10h16" /><path d="M8.5 3.5v4M15.5 3.5v4" /></svg>
);
export const TruckIcon = (p: P) => (
  <svg {...base(p)}><path d="M3.5 6.5h10v10h-10z" /><path d="M13.5 9.5h4l3 3.5v3.5h-7" /><circle cx="7.5" cy="17.5" r="1.75" /><circle cx="17" cy="17.5" r="1.75" /></svg>
);
export const LayersIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 4 3.5 8.5 12 13l8.5-4.5z" /><path d="m3.5 12.5 8.5 4.5 8.5-4.5" /><path d="m3.5 16 8.5 4.5 8.5-4.5" /></svg>
);
export const StarIcon = (p: P) => (
  <svg {...base(p)}><path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.7-5 2.7 1.1-5.5L4 9.7l5.6-.7z" /></svg>
);
export const BookIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 7c-2-1.6-4.7-2-7.5-2v13c2.8 0 5.5.4 7.5 2 2-1.6 4.7-2 7.5-2V5c-2.8 0-5.5.4-7.5 2z" /><path d="M12 7v13" /></svg>
);
export const ChatIcon = (p: P) => (
  <svg {...base(p)}><path d="M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5z" /><path d="M8.5 9.5h7M8.5 12.5h4" /></svg>
);
export const UploadIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 15V4.5M7.5 9 12 4.5 16.5 9" /><path d="M4.5 14.5v4h15v-4" /></svg>
);
export const SearchIcon = (p: P) => (
  <svg {...base(p)}><circle cx="11" cy="11" r="6" /><path d="m15.5 15.5 4 4" /></svg>
);
export const PlusIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 5.5v13M5.5 12h13" /></svg>
);
export const ShuffleIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 7h3.5c5 0 5 10 10 10H20M4 17h3.5c1.8 0 3-1.3 4-3M13 9.6C14 8.1 15.4 7 17.5 7H20" /><path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5" /></svg>
);
export const PencilIcon = (p: P) => (
  <svg {...base(p)}><path d="m5 19 .9-3.8L16.3 4.8a1.6 1.6 0 0 1 2.3 0l.6.6a1.6 1.6 0 0 1 0 2.3L8.8 18.1z" /><path d="m14.5 6.6 2.9 2.9" /></svg>
);
export const BulbIcon = (p: P) => (
  <svg {...base(p)}><path d="M9.5 17.5c0-2.5-3-3.6-3-7.3a5.5 5.5 0 0 1 11 0c0 3.7-3 4.8-3 7.3z" /><path d="M10 20.5h4" /></svg>
);
export const ListIcon = (p: P) => (
  <svg {...base(p)}><path d="M10 6.5h9.5M10 12h9.5M10 17.5h9.5" /><path d="m4 6.5 1.2 1.2L7.3 5.5M4 12l1.2 1.2L7.3 11M4 17.5l1.2 1.2 2.1-2.2" /></svg>
);
// Status marks
export const WarnIcon = (p: P) => (
  <svg {...base(p)}><path d="M10.3 5 3.8 16.5A2 2 0 0 0 5.5 19.5h13a2 2 0 0 0 1.7-3L13.7 5a2 2 0 0 0-3.4 0Z" /><path d="M12 9.5v3.5M12 16h.01" /></svg>
);
export const ProgressIcon = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="8" strokeDasharray="4 3.18" /></svg>
);
export const SentIcon = (p: P) => (
  <svg {...base(p)}><path d="M20 4.5 3.5 9.8l7 3.7 3.7 7z" /></svg>
);
export const DoneIcon = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="8.2" /><path d="m8.5 12.3 2.5 2.5 4.5-5" /></svg>
);
export const FailIcon = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="8.2" /><path d="m9.3 9.3 5.4 5.4M14.7 9.3l-5.4 5.4" /></svg>
);
export const ClockIcon = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="8.2" /><path d="M12 7.5V12l2.8 1.8" /></svg>
);
export const ReviewIcon = (p: P) => (
  <svg {...base(p)}><path d="M19 15a8 8 0 1 0-4.5 4.5" /><path d="m17 17 3.5 3.5" /><path d="M12.5 8 10 12.3h4L11.5 16" /></svg>
);
export const MenuIcon = (p: P) => (
  <svg {...base(p)}><path d="M4.5 8.5h15M4.5 15.5h9" /></svg>
);
export const NewChatIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 5H7a2.5 2.5 0 0 0-2.5 2.5v9A2.5 2.5 0 0 0 7 19h9a2.5 2.5 0 0 0 2.5-2.5V12" /><path d="m10 14 .6-2.8 7.1-7.1a1.3 1.3 0 0 1 1.9 0l.3.3a1.3 1.3 0 0 1 0 1.9l-7.1 7.1L10 14Z" /></svg>
);
// Courses and communities
export const HeartIcon = (p: P) => (
  <svg {...base(p)}><path d="M12 19.5S4.5 15.2 4.5 9.6A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.5 2.3c0 5.6-7.5 9.9-7.5 9.9Z" /></svg>
);
export const PinIcon = (p: P) => (
  <svg {...base(p)}><path d="M9 4h6l-.8 5.6 3.3 3.4h-11l3.3-3.4L9 4ZM12 13v7" /></svg>
);
export const PeopleIcon = (p: P) => (
  <svg {...base(p)}><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17 14.2a5.5 5.5 0 0 1 3.5 4.8" /></svg>
);
export const BellIcon = (p: P) => (
  <svg {...base(p)}><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5l1.5-1.5ZM10 20.5h4" /></svg>
);
export const TrophyIcon = (p: P) => (
  <svg {...base(p)}><path d="M7.5 4.5h9V10a4.5 4.5 0 0 1-9 0V4.5ZM7.5 6H4.5v1.5A3 3 0 0 0 7.6 10.5M16.5 6h3v1.5a3 3 0 0 1-3.1 3M12 14.5V18M8.5 19.5h7" /></svg>
);
export const FlagIcon = (p: P) => (
  <svg {...base(p)}><path d="M6 20.5V4.5h11l-2 4 2 4H6" /></svg>
);
export const GearIcon = (p: P) => (
  <svg {...base(p)}><path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9" /><circle cx="15" cy="7.5" r="2" /><circle cx="9" cy="16.5" r="2" /></svg>
);
export const ImageIcon = (p: P) => (
  <svg {...base(p)}><rect x="4" y="5" width="16" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.5" /><path d="m5 17 4.5-4 3 2.5L16 12l4 4" /></svg>
);
export const FileIcon = (p: P) => (
  <svg {...base(p)}><path d="M7 3.5h7l4 4v13H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5ZM14 3.5v4h4" /></svg>
);
export const TrashIcon = (p: P) => (
  <svg {...base(p)}><path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7" /></svg>
);
export const LinkIcon = (p: P) => (
  <svg {...base(p)}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
);
export const MegaphoneIcon = (p: P) => (
  <svg {...base(p)}><path d="M4.5 10v4H8l8.5 4V6L8 10H4.5ZM8.5 14.5l1.2 5H12l-1-4M19 10.5a2 2 0 0 1 0 3" /></svg>
);
