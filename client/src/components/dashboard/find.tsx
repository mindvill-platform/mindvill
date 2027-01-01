"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent, type SVGProps } from "react";
import { productsToFind } from "@/app/dashboard/find-action";
import { BookIcon, BoxIcon, ChartIcon, ChatIcon, CloseIcon, DotsIcon, DownloadIcon, HomeIcon, MoonIcon, PeopleIcon, PlayIcon, PlusIcon, SearchIcon, SparkIcon, StarIcon, StoreIcon, UploadIcon, WalletIcon } from "./icons";
import { brand } from "@/lib/brand";

const OPEN = "mv:find";
type Place = { href: string; title: string; more: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

// `more` is shown beside the name and searched too, so other words for the same thing work
const PLACES: Place[] = [
  { href: "/dashboard/products/new", title: "New product", more: "Add something to sell", icon: PlusIcon },
  { href: "/dashboard/courses", title: "Courses", more: "Teach, modules, pages, video, quizzes", icon: PlayIcon },
  { href: "/dashboard/community", title: "Community", more: "Members, posts, events, invites", icon: PeopleIcon },
  { href: "/dashboard/builder", title: brand.ai, more: "AI product builder, turn an idea into a digital product", icon: SparkIcon },
  { href: "/dashboard/sales", title: "Sales", more: "Orders, record a bank transfer, give access", icon: ChartIcon },
  { href: "/dashboard/payouts", title: "Earnings", more: "Money, fees, statements, bank account", icon: WalletIcon },
  { href: "/dashboard/products", title: "Products", more: "Everything you sell", icon: BoxIcon },
  { href: "/dashboard/academy", title: "Academy", more: "Free lessons, learn, courses", icon: BookIcon },
  { href: "/dashboard/store", title: "Store settings", more: "Name, link, bio, who pays the fee", icon: StoreIcon },
  { href: "/dashboard/import", title: "Import from another platform", more: "Selar, CSV, customers", icon: UploadIcon },
  { href: "/dashboard/support", title: "Support", more: "Tickets, help", icon: ChatIcon },
  { href: "/dashboard/more", title: "Appearance", more: "Light or dark mode", icon: MoonIcon },
  { href: "/dashboard/pro", title: "Pro", more: "Plan, AI, online courses", icon: StarIcon },
  { href: "/community", title: "Communities I’m in", more: "Feed, events, courses", icon: PeopleIcon },
  { href: "/library", title: "My purchases", more: "Things you bought", icon: DownloadIcon },
  { href: "/dashboard", title: "Home", more: "Overview", icon: HomeIcon },
  { href: "/dashboard/more", title: "More", more: "Account, log out", icon: DotsIcon },
];

export function FindButton({ compact = false }: { compact?: boolean }) {
  const open = () => window.dispatchEvent(new Event(OPEN));
  return compact ? (
    <button type="button" onClick={open} aria-label="Find a page or product" className="grid h-9 w-9 place-items-center rounded-full text-ink/80 hover:bg-sand/60">
      <SearchIcon width={21} height={21} />
    </button>
  ) : (
    <button type="button" onClick={open} className="group flex h-10 w-full items-center gap-3 rounded-xl border border-transparent px-3 text-[0.92rem] font-medium text-dust hover:bg-sand/50 hover:text-ink">
      <SearchIcon />
      Find
      <kbd className="ml-auto grid h-6 min-w-6 place-items-center rounded-md border border-sand bg-paper font-sans text-xs">/</kbd>
    </button>
  );
}

/** Press "/" anywhere in the dashboard to jump to a page or one of your products */
export function Find() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [products, setProducts] = useState<Place[] | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    const open = () => {
      if (dialog.current?.open) return;
      setText("");
      setAt(0);
      dialog.current?.showModal();
      if (asked.current) return;
      asked.current = true;
      productsToFind()
        .then((list) => setProducts(list.map((p) => ({ href: `/dashboard/products/${p.id}`, title: p.title, more: p.status === "published" ? "Product" : p.status === "draft" ? "Product, draft" : "Product, archived", icon: BoxIcon }))))
        .catch(() => (asked.current = false)); // pages can still be found; the products are tried again next time
    };
    const key = (e: globalThis.KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) {
        if (document.querySelector("dialog[open]")) return;
        e.preventDefault();
        open();
      }
    };
    window.addEventListener(OPEN, open);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener(OPEN, open);
      window.removeEventListener("keydown", key);
    };
  }, []);

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const all = [...PLACES, ...(products ?? [])];
  const inTitle = (p: Place) => words.every((w) => p.title.toLowerCase().includes(w));
  const found = words.length
    ? all.filter((p) => words.every((w) => `${p.title} ${p.more}`.toLowerCase().includes(w))).sort((a, b) => Number(inTitle(b)) - Number(inTitle(a))).slice(0, 8)
    : PLACES.slice(0, 7);
  const active = Math.min(at, found.length - 1);
  const close = () => dialog.current?.close();

  const key = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && found.length) {
      e.preventDefault();
      setAt((active + step + found.length) % found.length);
    }
    if (e.key === "Enter" && found[active]) {
      e.preventDefault();
      close();
      router.push(found[active].href);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Find a page or product"
      onClick={(e) => e.target === e.currentTarget && close()}
      className="mx-auto mt-[10dvh] w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-sand bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] open:animate-[pop_.2s_ease-out]"
    >
      <div className="flex items-center gap-3 border-b border-sand px-4">
        <SearchIcon className="shrink-0 text-dust" />
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAt(0);
          }}
          onKeyDown={key}
          role="combobox"
          aria-expanded="true"
          aria-controls="find-results"
          aria-activedescendant={found.length ? `find-${active}` : undefined}
          aria-label="Find a page or product"
          placeholder="Find a page or product"
          autoComplete="off"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-dust"
        />
        <button type="button" onClick={close} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-dust hover:bg-sand/60"><CloseIcon width={17} height={17} /></button>
      </div>
      <ul id="find-results" role="listbox" aria-label="Results" className="max-h-[60dvh] overflow-y-auto p-2">
        {found.map((p, i) => (
          <li key={p.href + p.title} id={`find-${i}`} role="option" aria-selected={i === active} onPointerMove={() => setAt(i)}>
            <Link href={p.href} onClick={close} tabIndex={-1} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${i === active ? "bg-sand/60" : ""}`}>
              <p.icon className={i === active ? "shrink-0 text-accent" : "shrink-0 text-dust"} />
              <span className="min-w-0 truncate font-medium">{p.title}</span>
              <span className="ml-auto hidden shrink-0 pl-3 text-sm text-dust sm:inline">{p.more}</span>
            </Link>
          </li>
        ))}
        {!found.length && <li role="presentation" className="px-3 py-8 text-center text-sm text-dust">Nothing called “{text.trim()}”. Try another word.</li>}
      </ul>
    </dialog>
  );
}
