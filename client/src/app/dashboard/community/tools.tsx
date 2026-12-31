"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CloseIcon, TrashIcon } from "@/components/dashboard/icons";
import { Confirm, Sheet } from "@/components/ui/sheet";
import type { Category, OwnCommunity } from "@/lib/community";
import { card, input, primary, problem, secondary, small } from "@/lib/looks";
import { lightPicture } from "@/lib/square-picture";
import { uploadToSignedUrl } from "@/lib/upload";
import { useAct } from "@/lib/use-act";
import { CoverField } from "../courses/cover-field";
import {
  addPastBuyersAction, cancelInviteAction, coverTicketAction, createCommunityAction, deleteCategoryAction, inviteAction, saveCategoryAction, setCoverAction, setJoinAction, updateCommunityAction, type Basics,
} from "./actions";

type Community = NonNullable<OwnCommunity["community"]>;

function Panel({ id, title, text, children }: { id: string; title: string; text?: ReactNode; children: ReactNode }) {
  return <section id={id} className={`${card} scroll-mt-6 p-5 sm:p-6`}><h2 className="text-lg font-semibold">{title}</h2>{text && <p className="mt-1 text-sm text-dust">{text}</p>}<div className="mt-4">{children}</div></section>;
}
const Wrong = ({ text }: { text: string | null | undefined }) => (text ? <p role="alert" className={`${problem} mt-3`}>{text}</p> : null);
const label = "flex flex-col gap-1.5 text-sm font-semibold";

const ACCESS: [Basics["access"], string, string][] = [
  ["free", "Free to join", "Anyone with your link can come in. Good for growing an audience."],
  ["product", "Comes with something you sell", "People who buy a product, service or course you choose get in at once."],
];
function AccessChoice({ value, onChange, legend = false }: { legend?: boolean; value: Basics["access"]; onChange: (value: Basics["access"]) => void }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className={legend ? "mb-2 text-sm font-semibold" : "sr-only"}>Who can join?</legend>
      {ACCESS.map(([key, title, text]) => (
        <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-sand p-4 has-checked:border-accent has-checked:bg-accent/6">
          <input type="radio" name="access" checked={value === key} onChange={() => onChange(key)} className="mt-1 h-4 w-4 shrink-0 accent-forest" />
          <span><span className="block font-semibold">{title}</span><span className="mt-0.5 block text-sm text-dust">{text}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

export function StartForm({ store }: { store: string }) {
  const [v, setV] = useState<Basics>({ name: `${store} community`.slice(0, 60), tagline: "", access: "free" });
  const { pending, error, run } = useAct();
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => createCommunityAction(v)); }} className={`${card} space-y-5 p-5 sm:p-7`}>
      <label className={label}>Name<input value={v.name} maxLength={60} onChange={(e) => setV({ ...v, name: e.target.value })} className={`${input} font-normal`} /></label>
      <label className={label}><span>In one line, what is it for? <span className="font-normal text-dust">(optional)</span></span><input value={v.tagline} maxLength={140} onChange={(e) => setV({ ...v, tagline: e.target.value })} placeholder="Home bakers in Nigeria, turning weekend orders into a business" className={`${input} font-normal`} /></label>
      <AccessChoice legend value={v.access} onChange={(access) => setV({ ...v, access })} />
      <Wrong text={error} />
      <button type="submit" disabled={pending || v.name.trim().length < 3} className={primary}>{pending ? "Creating…" : "Create my community"}</button>
      <p className="text-sm text-dust">Nobody sees it until you open it.</p>
    </form>
  );
}

export function CoverPanel({ url }: { url: string | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const { error, setError, run } = useAct();
  async function pick(file: File) {
    setError(null);
    setBusy("Uploading…");
    try {
      const light = await lightPicture(file, 1920);
      const ticket = await coverTicketAction({ fileName: light.name, sizeBytes: light.size, mimeType: light.type });
      if (!ticket.ok) throw new Error(ticket.error);
      await uploadToSignedUrl(ticket.data.upload.signedUrl, light, (p) => setBusy(`${Math.round(p * 100)}%`));
      const done = await setCoverAction(ticket.data.upload.path);
      if (!done.ok) throw new Error(done.error);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }
  return (
    <Panel id="cover" title="Cover" text="People see it on your front page, and when the link is shared on WhatsApp.">
      <div className="max-w-md"><CoverField url={url} onPick={pick} busy={busy} what="community" /></div>
      <Wrong text={error} />
      {url && !busy && <button type="button" onClick={() => run(() => setCoverAction(null))} className="mt-2 text-sm font-medium text-dust hover:text-clay">Remove the cover</button>}
    </Panel>
  );
}

export function AboutPanel({ community: c }: { community: Community }) {
  const before = { name: c.name, tagline: c.tagline ?? "", about: c.about ?? "" };
  const [v, setV] = useState(before);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAct();
  const changed = JSON.stringify({ ...v, name: v.name.trim(), tagline: v.tagline.trim(), about: v.about.trim() }) !== JSON.stringify(before);
  return (
    <Panel id="about" title="About it">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => updateCommunityAction(v), () => setSaved(true)); }} className="space-y-4">
        <label className={label}>Name<input value={v.name} maxLength={60} onChange={(e) => setV({ ...v, name: e.target.value })} className={`${input} font-normal`} /></label>
        <label className={label}>In one line<input value={v.tagline} maxLength={140} onChange={(e) => setV({ ...v, tagline: e.target.value })} className={`${input} font-normal`} /></label>
        <label className={label}>What happens inside?<textarea value={v.about} rows={6} maxLength={4000} onChange={(e) => setV({ ...v, about: e.target.value })} placeholder={"Who is it for?\nWhat will they get out of it?\nHow often do you go live?"} className={`${input} font-normal`} /></label>
        <Wrong text={error} />
        <div className="flex items-center gap-3"><button type="submit" disabled={pending || !changed} className={primary}>{pending ? "Saving…" : "Save"}</button>{saved && !changed && <p role="status" className="text-sm font-semibold text-leaf">Saved</p>}</div>
      </form>
    </Panel>
  );
}

type Chosen = Record<string, { on: boolean; days: string }>;
/** Free, or with something they sell. The products come first when saving, because a community that's open needs at least one. */
export function JoinPanel({ community: c, products }: { community: Community; products: { id: string; title: string }[] }) {
  const before: Chosen = Object.fromEntries(c.products.map((p) => [p.id, { on: true, days: p.accessDays?.toString() ?? "" }]));
  const [v, setV] = useState(before);
  const [access, setAccess] = useState(c.access);
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, run } = useAct();
  const list = [...c.products.filter((p) => !products.some((x) => x.id === p.id)), ...products];
  const picked = (from: Chosen) => Object.entries(from).filter(([, p]) => p.on).map(([productId, p]) => ({ productId, accessDays: p.days.trim() ? Math.trunc(Number(p.days)) || 0 : null })).sort((a, b) => a.productId.localeCompare(b.productId));
  const moved = JSON.stringify(picked(v)) !== JSON.stringify(picked(before));
  const changed = access !== c.access || (access === "product" && moved);
  return (
    <Panel id="join" title="Who can join">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => setJoinAction(access, picked(v), moved), () => setMessage("Saved")); }}>
        <AccessChoice value={access} onChange={(a) => { setMessage(null); setAccess(a); }} />
        {access === "product" && <p className="mb-3 mt-5 text-sm text-dust">Choose what lets people in. They join as soon as the payment is confirmed, and a refund takes their place away again.</p>}
        {access === "product" && (list.length === 0 ? <p className="rounded-xl bg-sand/40 p-4 text-sm">You have nothing to sell yet. Add a product, then come back and choose it here.</p> : (
          <ul className="divide-y divide-sand rounded-xl border border-sand">
            {list.map((p) => {
              const now = v[p.id] ?? { on: false, days: "" };
              const live = c.products.find((x) => x.id === p.id);
              return (
                <li key={p.id} className="p-4">
                  <label className="flex items-center gap-3 font-medium"><input type="checkbox" checked={now.on} onChange={(e) => { setMessage(null); setV({ ...v, [p.id]: { ...now, on: e.target.checked } }); }} className="h-5 w-5 shrink-0 accent-forest" /><span className="min-w-0 [overflow-wrap:anywhere]">{p.title}</span></label>
                  {now.on && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3 pl-8 text-sm">
                      <label className="flex items-center gap-2">Stay for <input value={now.days} inputMode="numeric" onChange={(e) => { setMessage(null); setV({ ...v, [p.id]: { ...now, days: e.target.value.replace(/\D/g, "").slice(0, 4) } }); }} placeholder="Always" aria-label={`Days in the community for ${p.title}. Empty for always.`} className={`${input} w-24 py-1.5 text-center`} /> days</label>
                      {live && c.publishedAt && (live.includePast
                        ? <span className="text-leaf">Past buyers are in</span>
                        : <button type="button" disabled={pending || changed} onClick={() => run(() => addPastBuyersAction(p.id), ({ added }) => setMessage(added ? `${added} past ${added === 1 ? "buyer" : "buyers"} let in. We’re emailing them.` : "Nobody has bought it yet, or they’re already in."))} className={small}>Let past buyers in</button>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
        <Wrong text={error} />
        <div className="mt-4 flex flex-wrap items-center gap-3"><button type="submit" disabled={pending || !changed || (access === "product" && !picked(v).length)} className={primary}>{pending ? "One moment…" : "Save"}</button>{message && !changed && <p role="status" className="text-sm font-semibold text-leaf">{message}</p>}</div>
      </form>
    </Panel>
  );
}

export function InvitesPanel({ community: c }: { community: Community }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, run } = useAct();
  const emails = text.split(/[\s,;]+/).filter(Boolean);
  if (!c.publishedAt) return <Panel id="invites" title="Invite people"><p className="text-sm text-dust">Open your community first, so they have somewhere to go.</p></Panel>;
  return (
    <Panel id="invites" title="Invite people" text="They get an email with your link and come in free, whatever the community costs.">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); setMessage(null); run(() => inviteAction(emails), ({ invited, already }) => { setText(""); setMessage(`${invited} invited${already ? `. ${already} ${already === 1 ? "was" : "were"} already invited or can’t join` : ""}.`); }); }}>
        <textarea value={text} rows={3} onChange={(e) => setText(e.target.value)} aria-label="Email addresses" placeholder="tolu@example.com, ngozi@example.com" className={input} />
        <Wrong text={error} />
        <div className="mt-3 flex flex-wrap items-center gap-3"><button type="submit" disabled={pending || !emails.length} className={primary}>{pending ? "Sending…" : emails.length > 1 ? `Invite ${emails.length} people` : "Invite"}</button>{message && <p role="status" className="text-sm font-semibold text-leaf">{message}</p>}</div>
      </form>
      {c.waiting.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-semibold text-dust">{c.waiting.length} not in yet</summary>
          <ul className="mt-2 divide-y divide-sand">{c.waiting.map((w) => <li key={w.id} className="flex items-center justify-between gap-3 py-1.5 text-sm"><span className="min-w-0 truncate">{w.email}</span><button type="button" disabled={pending} onClick={() => run(() => cancelInviteAction(w.id))} aria-label={`Take back the invite to ${w.email}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-dust hover:bg-sand/60"><CloseIcon width={15} height={15} /></button></li>)}</ul>
        </details>
      )}
    </Panel>
  );
}

export function CategoriesPanel({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [asking, setAsking] = useState<Category | null>(null);
  const { pending, error, setError, run } = useAct();
  return (
    <Panel id="categories" title="Categories" text="They keep the feed tidy, so people find what they need.">
      <ul className="flex flex-wrap gap-2">
        {categories.map((c) => <li key={c.id}><button type="button" onClick={() => setEditing(c)} className={small} aria-label={`Edit the category ${c.name}`}>{c.name}{c.staffOnly && <span className="font-normal text-dust">only you</span>}</button></li>)}
        <li><button type="button" onClick={() => setEditing("new")} className="inline-flex h-9 items-center rounded-full bg-accent/10 px-4 text-sm font-semibold text-accent">Add a category</button></li>
      </ul>
      {editing && <CategorySheet category={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDelete={(c) => { setEditing(null); setAsking(c); }} />}
      {asking && <Confirm title={`Delete “${asking.name}”?`} text="Posts in it stay in the feed, without a category." action="Delete category" pending={pending} error={error} onYes={() => run(() => deleteCategoryAction(asking.id), () => setAsking(null))} onClose={() => { setError(null); setAsking(null); }} />}
    </Panel>
  );
}

function CategorySheet({ category, onClose, onDelete }: { category: Category | null; onClose: () => void; onDelete: (c: Category) => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [staffOnly, setStaffOnly] = useState(category?.staffOnly ?? false);
  const { pending, error, run } = useAct();
  return (
    <Sheet title={category ? "Edit category" : "New category"} onClose={onClose}>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => saveCategoryAction(category?.id ?? null, { name, staffOnly }), onClose); }} className="space-y-4">
        <label className={label}>Name<input autoFocus value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Wins, Questions, Resources" className={`${input} font-normal`} /></label>
        <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={staffOnly} onChange={(e) => setStaffOnly(e.target.checked)} className="h-4 w-4 accent-forest" /> Only you and moderators can post in it</label>
        <Wrong text={error} />
        <div className="flex flex-wrap items-center gap-2"><button type="submit" disabled={pending || name.trim().length < 2} className={primary}>{pending ? "Saving…" : "Save"}</button>{category && <button type="button" onClick={() => onDelete(category)} className="inline-flex h-11 items-center gap-2 px-3 text-sm font-semibold text-clay"><TrashIcon width={16} height={16} /> Delete</button>}</div>
      </form>
    </Sheet>
  );
}

const FROM = [0, 5, 15, 40, 100, 250, 500, 1000, 2000];
export function LevelsPanel({ community: c }: { community: Community }) {
  const [names, setNames] = useState(c.levelNames);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAct();
  const changed = names.some((n, i) => n.trim() !== c.levelNames[i]);
  return (
    <Panel id="levels" title="Levels" text="Members get a point for every like from someone else, and move up nine levels. A course can open at the level you choose.">
      <label className="flex items-center gap-3 font-medium"><input type="checkbox" checked={c.leaderboard} disabled={pending} onChange={(e) => { const leaderboard = e.target.checked; run(() => updateCommunityAction({ leaderboard })); }} className="h-5 w-5 accent-forest" /> Show levels and the leaderboard</label>
      {c.leaderboard && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => updateCommunityAction({ levelNames: names }), () => setSaved(true)); }} className="mt-5">
          <ol className="grid gap-2 sm:grid-cols-3">
            {names.map((n, i) => (
              <li key={i}><label className="flex items-center gap-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span><span className="min-w-0 flex-1"><input value={n} maxLength={30} onChange={(e) => { setSaved(false); setNames(names.map((x, k) => (k === i ? e.target.value : x))); }} aria-label={`Name of level ${i + 1}, from ${FROM[i]} points`} className={`${input} py-2`} /></span></label></li>
            ))}
          </ol>
          <div className="mt-4 flex items-center gap-3"><button type="submit" disabled={pending || !changed} className={secondary}>{pending ? "Saving…" : "Save names"}</button>{saved && !changed && <p role="status" className="text-sm font-semibold text-leaf">Saved</p>}</div>
        </form>
      )}
      <Wrong text={error} />
    </Panel>
  );
}

export function OpenButton({ open }: { open: boolean }) {
  const [asking, setAsking] = useState(false);
  const { pending, error, setError, run } = useAct();
  const set = (published: boolean) => run(() => updateCommunityAction({ published }), () => setAsking(false));
  return (
    <div>
      {open ? <button type="button" onClick={() => setAsking(true)} className="text-sm font-semibold text-clay hover:underline">Close the community</button>
        : <button type="button" disabled={pending} onClick={() => set(true)} className={`${primary} h-12 px-6 text-base`}>{pending ? "Opening…" : "Open the doors"}</button>}
      {!asking && <Wrong text={error} />}
      {asking && <Confirm title="Close your community?" text="Members can’t get in until you open it again. Nothing is deleted, and nobody is refunded, so tell people who paid what’s happening." action="Close it" pending={pending} error={error} onYes={() => set(false)} onClose={() => { setError(null); setAsking(false); }} />}
    </div>
  );
}
