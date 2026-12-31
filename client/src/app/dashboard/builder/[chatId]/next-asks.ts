import type { BuilderMessage } from "@/lib/api";
import type { ProductDoc } from "@/lib/document";
import { formatNaira } from "@/lib/money";

/** What a creator could ask for next, worked out from the product as it is. Never something they've already asked. */
export function nextAsks(doc: ProductDoc | null, messages: BuilderMessage[]): string[] {
  if (!doc) return [];
  const asked = new Set(messages.filter((m) => m.from === "creator").map((m) => m.parts[0]?.text.trim()));
  const unwritten = doc.sections.find((s) => !s.body);
  const ideas = unwritten
    ? [`Carry on writing from “${unwritten.title}”`, "Change the outline first"]
    : [
        ...(doc.listing ? [] : ["Write its store page"]),
        "Write a WhatsApp message to launch it",
        ...(doc.listing?.price ? [`Is ${formatNaira(doc.listing.price)} the right price?`] : []),
        ...(doc.kind === "checklist" || doc.sections.some((s) => /checklist/i.test(s.title)) ? [] : ["Add a checklist at the end"]),
        "Add more examples in naira",
        "Use simpler English",
      ];
  return ideas.filter((i) => !asked.has(i)).slice(0, 3);
}
