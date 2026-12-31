"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { deletePostAction, pinPostAction, reportAction } from "@/app/community/actions";
import { FlagIcon, PencilIcon, PinIcon, TrashIcon } from "@/components/dashboard/icons";
import { Menu, menuItem } from "@/components/ui/menu";
import { Confirm, Sheet } from "@/components/ui/sheet";
import type { Post } from "@/lib/community";
import { primary, problem } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import type { Room } from "./room";

/** What this person may do with a post. alone: they're on the post's own page. */
export function PostMenu({ room, post, alone = false, onEdit, onGone }: { room: Room; post: Post; alone?: boolean; onEdit?: () => void; onGone?: () => void }) {
  const [open, setOpen] = useState<"delete" | "report" | null>(null);
  const { pending, error, setError, run } = useAct();
  const close = () => { setError(null); setOpen(null); };
  const canEdit = post.mine && !room.readOnly;
  return (
    <>
      <Menu label={`Options for ${post.title}`}>
        {canEdit && (onEdit ? <button type="button" className={menuItem} onClick={onEdit}><PencilIcon width={16} height={16} /> Edit</button> : <Link href={`/community/${room.slug}/posts/${post.id}?edit=1`} className={menuItem}><PencilIcon width={16} height={16} /> Edit</Link>)}
        {room.staff && !room.readOnly && <button type="button" className={menuItem} onClick={() => run(() => pinPostAction(room.slug, post.id, !post.pinned))}><PinIcon width={16} height={16} /> {post.pinned ? "Unpin" : "Pin to the top"}</button>}
        {!post.mine && <button type="button" className={menuItem} onClick={() => setOpen("report")}><FlagIcon width={16} height={16} /> Report</button>}
        {(post.mine || room.staff) && <button type="button" className={`${menuItem} text-clay`} onClick={() => setOpen("delete")}><TrashIcon width={16} height={16} /> Delete</button>}
      </Menu>
      {error && !open && <Sheet title="That didn’t work" onClose={() => setError(null)}><p>{error}</p></Sheet>}
      {open === "delete" && <Confirm title="Delete this post?" text="The post and its comments go for everyone. You can’t undo this." action="Delete post" pending={pending} error={error} onYes={() => run(() => deletePostAction(room.slug, post.id, alone), () => { close(); onGone?.(); })} onClose={close} />}
      {open === "report" && <ReportSheet room={room} about={{ postId: post.id }} onClose={close} />}
    </>
  );
}

const REASONS = ["Spam or a scam", "Rude or hurtful", "Not what this community is for"];

export function ReportSheet({ room, about, onClose }: { room: Room; about: { postId: string } | { commentId: string }; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useAct();
  const text = reason === "other" ? other.trim() : reason;
  return (
    <Sheet title={sent ? "Thank you" : "What’s wrong with it?"} onClose={onClose}>
      {sent ? <p>The people who run {room.name} will take a look. They don’t tell the person who reported them.</p> : (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => reportAction(room.slug, about, text), () => setSent(true)); }} className="space-y-3">
          {[...REASONS, "other"].map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-3 rounded-xl border border-sand px-4 has-checked:border-accent has-checked:bg-accent/8"><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-forest" /> {r === "other" ? "Something else" : r}</label>
          ))}
          {reason === "other" && <textarea autoFocus rows={3} maxLength={500} value={other} onChange={(e) => setOther(e.target.value)} aria-label="What’s wrong" className="block w-full rounded-xl border border-sand bg-white p-3 text-base" />}
          {error && <p role="alert" className={problem}>{error}</p>}
          <button type="submit" disabled={pending || text.length < 3} className={primary}>{pending ? "Sending…" : "Send report"}</button>
        </form>
      )}
    </Sheet>
  );
}
