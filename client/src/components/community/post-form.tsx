"use client";

import { useState, type FormEvent } from "react";
import { createPostAction, updatePostAction } from "@/app/community/actions";
import type { Result } from "@/lib/act";
import type { Category, Post } from "@/lib/community";
import { card, input, primary, problem, secondary } from "@/lib/looks";
import { useAct } from "@/lib/use-act";
import { Avatar } from "./person";
import { PictureField, sendPicture } from "./picture-field";
import type { Room } from "./room";

/** Sends the picture first, if there's a new one. What goes wrong with it comes back like any other mistake. */
async function withPicture<T>(slug: string, file: File | null, then: (path: string | undefined) => Promise<Result<T>>): Promise<Result<T>> {
  let path: string | undefined;
  try {
    if (file) path = await sendPicture(slug, file);
  } catch (e) {
    return { ok: false, error: (e as Error).message, code: "picture", fields: {} };
  }
  return then(path);
}

/** Closed, it's one line to press. Open, it's a title, some words, and a picture if they like. */
export function Composer({ room, categories, first }: { room: Room; categories: Category[]; first: boolean }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  if (room.readOnly) return null;
  return open ? (
    <PostForm room={room} categories={categories} onClose={() => setOpen(false)} onDone={(message) => { setOpen(false); setSent(message); }} />
  ) : (
    <div>
      <button type="button" onClick={() => { setSent(null); setOpen(true); }} className={`${card} flex w-full items-center gap-3 p-3.5 text-left text-dust hover:border-accent/50 sm:p-4`}>
        <Avatar person={room.me} />
        <span className="min-w-0 flex-1 truncate">{first ? "Say hello and tell people what you’re working on" : "Ask something, or share how it’s going"}</span>
        <span className="hidden h-9 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white sm:inline-flex">New post</span>
      </button>
      {sent && <p role="status" className="mt-2 px-1 text-sm font-semibold text-leaf">{sent}</p>}
    </div>
  );
}

export function PostForm({ room, categories, post, onClose, onDone }: { room: Room; categories: Category[]; post?: Post; onClose: () => void; onDone: (message: string) => void }) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [category, setCategory] = useState(post?.category?.id ?? "");
  const [announcement, setAnnouncement] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [keep, setKeep] = useState(true);
  const { pending, error, run } = useAct();
  const own = categories.filter((c) => room.staff || !c.staffOnly || c.id === post?.category?.id);

  function submit(e: FormEvent) {
    e.preventDefault();
    const words = { title, body, categoryId: category || null };
    if (post) run(() => withPicture(room.slug, file, (path) => updatePostAction(room.slug, post.id, { ...words, imagePath: path ?? (keep ? undefined : null) })), () => onDone("Saved"));
    else run(() => withPicture(room.slug, file, (path) => createPostAction(room.slug, { ...words, imagePath: path ?? null, announcement })),
      ({ emailed }) => onDone(!announcement ? "Posted" : emailed ? "Posted, and we’re emailing your members" : "Posted. Members see it in the app. Only the first announcement in a day goes by email."));
  }
  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-4 sm:p-5`}>
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label="Title" placeholder="Title" className="w-full bg-transparent text-xl font-semibold outline-none placeholder:text-dust/70" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} rows={6} aria-label="Your post" placeholder="Write here. Links become pressable by themselves." className="block w-full resize-y bg-transparent text-base leading-relaxed outline-none placeholder:text-dust/70" />
      <PictureField file={file} kept={keep ? post?.image : null} onChange={setFile} onRemoveKept={() => setKeep(false)} disabled={pending} />
      {error && <p role="alert" className={problem}>{error}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-sand pt-4">
        {own.length > 0 && (
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={`${input} w-auto max-w-full py-2`}>
            <option value="">No category</option>
            {own.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {room.staff && !post && (
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={announcement} onChange={(e) => setAnnouncement(e.target.checked)} className="h-4 w-4 accent-forest" /> Announce it to everyone</label>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" disabled={pending} onClick={onClose} className={secondary}>Cancel</button>
          <button type="submit" disabled={pending || title.trim().length < 3} className={primary}>{pending ? (file ? "Sending…" : "Saving…") : post ? "Save" : "Post"}</button>
        </div>
      </div>
    </form>
  );
}
