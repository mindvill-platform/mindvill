"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { CloseIcon, MenuIcon, NewChatIcon } from "@/components/dashboard/icons";
import { Working } from "@/components/ui/working";
import type { BuilderChatRow } from "@/lib/api";
import { longDate } from "@/lib/dates";
import { chatsAction } from "./actions";
import { DeleteChat } from "./delete-chat";

const round = "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sand bg-paper text-ink hover:border-ink/25";

/** The top of every builder page: past chats on the left, a new one on the right */
export function ChatBar({ chatId, children }: { chatId?: string; children: ReactNode }) {
  return (
    <div className="relative z-10 flex shrink-0 items-center justify-between gap-3">
      <PastChats current={chatId} />
      <div className="flex min-w-0 justify-center">{children}</div>
      {chatId ? <Link href="/dashboard/builder" aria-label="New chat" title="New chat" className={round}><NewChatIcon /></Link> : <span className="w-10 shrink-0" />}
    </div>
  );
}

const progress = (chat: BuilderChatRow) =>
  chat.productId ? "In your store" : !chat.sections ? "Just an idea so far" : chat.written < chat.sections ? `${chat.written} of ${chat.sections} sections written` : "Written, not in your store yet";

function PastChats({ current }: { current?: string }) {
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const [chats, setChats] = useState<BuilderChatRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    sheet.current?.showModal();
    setError(null);
    const result = await chatsAction().catch(() => null);
    if (result?.ok) setChats(result.chats);
    else setError(result?.error ?? "We couldn't load your chats. Check your connection and try again.");
  };
  const close = () => sheet.current?.close();
  const removed = (id: string) => {
    setChats((now) => now && now.filter((c) => c.id !== id));
    if (id === current) {
      close();
      router.push("/dashboard/builder");
    }
  };

  return (
    <>
      <button type="button" onClick={() => void open()} aria-label="Your chats" title="Your chats" className={round}><MenuIcon /></button>
      <dialog
        ref={sheet}
        aria-label="Your chats"
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-[min(22rem,88vw)] border-r border-sand bg-cream p-0 text-ink shadow-2xl backdrop:bg-black/40 open:animate-[sheet-in_.24s_ease-out]"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 pb-3 pt-5">
            <h2 className="font-headline text-2xl">Your chats</h2>
            <button type="button" onClick={close} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-dust hover:bg-sand/60"><CloseIcon width={18} height={18} /></button>
          </div>
          <Link href="/dashboard/builder" onClick={close} className="mx-3 mb-3 flex h-11 items-center gap-2.5 rounded-xl border border-sand bg-paper px-3.5 text-sm font-semibold hover:border-ink/25">
            <NewChatIcon width={18} height={18} className="text-accent" /> New chat
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
            {error && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">{error}</p>}
            {!chats && !error && <Working say="Loading your chats" className="px-2 py-4" />}
            {chats?.length === 0 && <p className="px-2 py-4 text-sm text-dust">Nothing here yet. Every chat you start is saved here, with the product you made in it.</p>}
            {chats && chats.length > 0 && (
              <ul className="space-y-1">
                {chats.map((chat) => (
                  <li key={chat.id} className={`relative flex items-start rounded-xl ${chat.id === current ? "bg-sand/70" : "hover:bg-sand/40"}`}>
                    <div className="min-w-0 flex-1 py-2.5 pl-3">
                      <Link href={`/dashboard/builder/${chat.id}`} onClick={close} aria-current={chat.id === current ? "page" : undefined} className="block truncate text-[0.95rem] font-medium after:absolute after:inset-0 after:rounded-xl">{chat.title}</Link>
                      <span className="mt-0.5 block text-xs text-dust">{progress(chat)}</span>
                      <span className="block text-xs text-dust">{longDate.format(new Date(chat.updatedAt))}</span>
                    </div>
                    <div className="relative z-10"><DeleteChat id={chat.id} title={chat.title} open={chat.id === current} onDeleted={() => removed(chat.id)} /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
