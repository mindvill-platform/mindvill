"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addCommentAction, deleteCommentAction, editCommentAction, moreCommentsAction } from "@/app/community/actions";
import { FlagIcon, PencilIcon, TrashIcon } from "@/components/dashboard/icons";
import { LinkedText } from "@/components/storefront/linked-text";
import { Menu, menuItem } from "@/components/ui/menu";
import { Confirm } from "@/components/ui/sheet";
import type { Comments as Page, Reply } from "@/lib/community";
import { nowMs } from "@/lib/dates";
import { primary, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { Like } from "./like";
import { Avatar, RoleTag } from "./person";
import { ReportSheet } from "./post-menu";
import type { Room } from "./room";
import { Ago } from "./time";

type Thread = Page["items"][number];

/** The page keeps its own list, so writing or deleting one doesn't load everything again */
export function Comments({ room, post, first, total }: { room: Room; post: string; first: Page; total: number }) {
  const [items, setItems] = useState(first.items);
  const [next, setNext] = useState(first.next);
  const [count, setCount] = useState(total);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const { pending, error, run } = useAct();

  // From a notification: bring that comment into view
  useEffect(() => {
    if (location.hash.startsWith("#c-")) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" });
  }, []);

  const added = (id: string, body: string, parentId: string | null) => {
    const mine: Reply = { id, body, deleted: false, edited: false, createdAt: new Date(nowMs()).toISOString(), likes: 0, liked: false, author: room.me, mine: true };
    setItems((all) => (parentId ? all.map((t) => (t.id === parentId ? { ...t, replies: [...t.replies, mine] } : t)) : [...all, { ...mine, replies: [] }]));
    setCount((n) => n + 1);
    setReplyTo(null);
  };
  const changed = (id: string, body: string) => {
    const fix = <T extends Reply>(c: T): T => (c.id === id ? { ...c, body, edited: true } : c);
    setItems((all) => all.map((t) => ({ ...fix(t), replies: t.replies.map(fix) })));
  };
  const gone = (id: string) => {
    // One with replies leaves a gap, so the replies still make sense
    setItems((all) => all.flatMap((t) => (t.id === id ? (t.replies.length ? [{ ...t, deleted: true, body: "", author: null }] : []) : [{ ...t, replies: t.replies.filter((r) => r.id !== id) }]))
      .filter((t) => !t.deleted || t.replies.length > 0));
    setCount((n) => n - 1);
  };
  const more = () => run(() => moreCommentsAction(room.slug, post, next!), (page) => {
    setItems((all) => { const seen = new Set(page.items.map((t) => t.id)); return [...all.filter((t) => !seen.has(t.id)), ...page.items]; });
    setNext(page.next);
  });

  return (
    <section id="comments" aria-label="Comments" className="scroll-mt-20 space-y-5">
      <h2 className="text-lg font-semibold">{count === 0 ? "No comments yet" : `${count} ${count === 1 ? "comment" : "comments"}`}</h2>
      {!room.readOnly && <Write room={room} post={post} parentId={null} placeholder={count === 0 ? "Be the first to comment" : "Add a comment"} onDone={added} />}
      <ol className="space-y-5">
        {items.map((t: Thread) => (
          <li key={t.id}>
            <One room={room} comment={t} onReply={() => t.author && setReplyTo({ id: t.id, name: t.author.name })} onChanged={changed} onGone={gone} />
            {(t.replies.length > 0 || replyTo?.id === t.id) && (
              <div className="ml-5 mt-4 space-y-4 border-l-2 border-sand pl-4 sm:ml-5 sm:pl-6">
                {t.replies.map((r) => <One key={r.id} room={room} comment={r} onReply={() => r.author && setReplyTo({ id: t.id, name: r.author.name })} onChanged={changed} onGone={gone} />)}
                {replyTo?.id === t.id && <Write key={replyTo.name} room={room} post={post} parentId={t.id} placeholder={`Reply to ${replyTo.name}`} onDone={added} onClose={() => setReplyTo(null)} />}
              </div>
            )}
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      {next && <button type="button" disabled={pending} onClick={more} className={secondary}>{pending ? "Loading…" : "Show more comments"}</button>}
    </section>
  );
}

const box = "block w-full resize-y rounded-2xl border border-sand bg-paper px-4 py-3 text-base leading-relaxed placeholder:text-dust focus:outline-2 focus:outline-accent";

function Write({ room, post, parentId, placeholder, onDone, onClose }: { room: Room; post: string; parentId: string | null; placeholder: string; onDone: (id: string, body: string, parentId: string | null) => void; onClose?: () => void }) {
  const [body, setBody] = useState("");
  const [open, setOpen] = useState(Boolean(onClose));
  const { pending, error, run } = useAct();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (text) run(() => addCommentAction(room.slug, post, text, parentId), ({ id }) => { setBody(""); setOpen(false); onDone(id, text, parentId); });
  };
  return (
    <form onSubmit={submit} className="flex items-start gap-3">
      <Avatar person={room.me} size={parentId ? "sm" : "md"} />
      <div className="min-w-0 flex-1 space-y-2">
        <textarea autoFocus={Boolean(onClose)} rows={open ? 3 : 1} maxLength={3000} value={body} onFocus={() => setOpen(true)} onChange={(e) => setBody(e.target.value)} aria-label={placeholder} placeholder={placeholder} className={box} />
        {error && <p role="alert" className="text-sm text-clay">{error}</p>}
        {open && (
          <div className="flex gap-2">
            <button type="submit" disabled={pending || !body.trim()} className={`${primary} h-10`}>{pending ? "Sending…" : parentId ? "Reply" : "Comment"}</button>
            {onClose && <button type="button" onClick={onClose} className="h-10 px-3 text-sm font-semibold text-dust hover:text-ink">Cancel</button>}
          </div>
        )}
      </div>
    </form>
  );
}

function One({ room, comment: c, onReply, onChanged, onGone }: { room: Room; comment: Reply; onReply: () => void; onChanged: (id: string, body: string) => void; onGone: (id: string) => void }) {
  const [open, setOpen] = useState<"edit" | "delete" | "report" | null>(null);
  const [body, setBody] = useState(c.body);
  const { pending, error, setError, run } = useAct();
  const close = () => { setError(null); setOpen(null); };
  if (c.deleted || !c.author) return <p className="pl-[3.25rem] text-sm italic text-dust">This comment was deleted.</p>;
  return (
    <div id={`c-${c.id}`} className="flex scroll-mt-24 items-start gap-3 rounded-2xl target:bg-accent/8 target:outline-8 target:outline-accent/8">
      <Avatar person={c.author} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[0.95rem] font-semibold">{c.author.name}</span><RoleTag role={c.author.role} />
          <span className="shrink-0 text-sm text-dust"><Ago at={c.createdAt} />{c.edited && ", edited"}</span>
        </div>
        {open === "edit" ? (
          <form className="mt-1.5 space-y-2" onSubmit={(e) => { e.preventDefault(); const text = body.trim(); if (text) run(() => editCommentAction(room.slug, c.id, text), () => { onChanged(c.id, text); close(); }); }}>
            <textarea autoFocus rows={3} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Edit your comment" className={box} />
            {error && <p role="alert" className="text-sm text-clay">{error}</p>}
            <div className="flex gap-2"><button type="submit" disabled={pending || !body.trim()} className={`${primary} h-10`}>{pending ? "Saving…" : "Save"}</button><button type="button" onClick={() => { setBody(c.body); close(); }} className="h-10 px-3 text-sm font-semibold text-dust">Cancel</button></div>
          </form>
        ) : <LinkedText text={c.body} className="mt-0.5 leading-relaxed" />}
        <div className="-ml-2.5 flex items-center">
          <Like room={room} what={{ comment: c.id }} liked={c.liked} likes={c.likes} mine={c.mine} />
          {!room.readOnly && <button type="button" onClick={onReply} className="h-9 rounded-full px-2.5 text-sm font-semibold text-dust hover:bg-sand/50">Reply</button>}
          <Menu label={`Options for the comment by ${c.author.name}`}>
            {c.mine && !room.readOnly && <button type="button" className={menuItem} onClick={() => setOpen("edit")}><PencilIcon width={16} height={16} /> Edit</button>}
            {!c.mine && <button type="button" className={menuItem} onClick={() => setOpen("report")}><FlagIcon width={16} height={16} /> Report</button>}
            {(c.mine || room.staff) && <button type="button" className={`${menuItem} text-clay`} onClick={() => setOpen("delete")}><TrashIcon width={16} height={16} /> Delete</button>}
          </Menu>
        </div>
      </div>
      {open === "delete" && <Confirm title="Delete this comment?" text="It goes for everyone. You can’t undo this." action="Delete comment" pending={pending} error={error} onYes={() => run(() => deleteCommentAction(room.slug, c.id), () => { close(); onGone(c.id); })} onClose={close} />}
      {open === "report" && <ReportSheet room={room} about={{ commentId: c.id }} onClose={close} />}
    </div>
  );
}
