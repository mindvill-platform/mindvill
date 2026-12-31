"use client";

import { useState } from "react";
import { moderateAction } from "@/app/community/actions";
import { Menu, menuItem } from "@/components/ui/menu";
import { Confirm, Sheet } from "@/components/ui/sheet";
import type { Member } from "@/lib/community";
import { useAct } from "@/lib/use-act";
import type { Room } from "./room";

/** What the owner and moderators can do with someone. The API has the same rules, and the last word. */
export function MemberMenu({ room, member: m }: { room: Room; member: Pick<Member, "id" | "name" | "role" | "state" | "me"> }) {
  const [asking, setAsking] = useState<"remove" | "ban" | null>(null);
  const { pending, error, setError, run } = useAct();
  if (!room.staff || m.me || m.role === "owner" || (m.role === "moderator" && !room.owner)) return null;
  const close = () => { setError(null); setAsking(null); };
  const act = (action: "unban" | "promote" | "demote") => <button type="button" disabled={pending} className={menuItem} onClick={() => run(() => moderateAction(room.slug, m.id, action))}>{{ unban: "Let them back", promote: "Make a moderator", demote: "Stop being a moderator" }[action]}</button>;
  return (
    <>
      <Menu label={`Options for ${m.name}`}>
        {room.owner && m.state === "active" && act(m.role === "moderator" ? "demote" : "promote")}
        {m.state === "active" && <button type="button" className={menuItem} onClick={() => setAsking("remove")}>Remove</button>}
        {m.state === "banned" ? act("unban") : <button type="button" className={`${menuItem} text-clay`} onClick={() => setAsking("ban")}>Ban</button>}
      </Menu>
      {error && !asking && <Sheet title="That didn’t work" onClose={() => setError(null)}><p>{error}</p></Sheet>}
      {asking && (
        <Confirm title={asking === "ban" ? `Ban ${m.name}?` : `Remove ${m.name}?`}
          text={asking === "ban" ? "They lose access now, and can’t come back, even by buying again. You can lift a ban later. Banning doesn’t refund them." : "They lose access now. They can come back by joining or buying again. Removing doesn’t refund them."}
          action={asking === "ban" ? "Ban" : "Remove"} pending={pending} error={error} onYes={() => run(() => moderateAction(room.slug, m.id, asking), close)} onClose={close} />
      )}
    </>
  );
}
