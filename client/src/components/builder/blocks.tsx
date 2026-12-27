import { memo } from "react";
import { parseBlocks, type Block, type Run } from "@/lib/document";

/** Text the AI wrote, in the same simple markdown as the PDF. Plain elements only, never raw HTML. */
export const Blocks = memo(function Blocks({ text, skipTitle, className = "" }: { text: string; skipTitle?: string; className?: string }) {
  const blocks = parseBlocks(text);
  const first = blocks[0];
  // As in the PDF: a first line that only repeats the section's title is left out
  if (skipTitle && first?.type === "heading" && first.runs.map((r) => r.text).join("").trim().toLowerCase() === skipTitle.trim().toLowerCase()) blocks.shift();
  return (
    <div className={`space-y-3 break-words ${className}`}>
      {blocks.map((block, i) => (
        <OneBlock key={i} block={block} />
      ))}
    </div>
  );
});

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) =>
    run.link ? (
      <a key={i} href={run.link} target="_blank" rel="noreferrer nofollow" className="font-medium text-accent underline underline-offset-2">
        {run.text}
      </a>
    ) : run.bold ? (
      <strong key={i} className="font-semibold">{run.text}</strong>
    ) : run.italic ? (
      <em key={i}>{run.text}</em>
    ) : (
      run.text
    ),
  );
}

function OneBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return block.level === 2 ? (
        <h4 className="pt-2 text-[1.08em] font-semibold"><Runs runs={block.runs} /></h4>
      ) : (
        <h5 className="pt-1 font-semibold"><Runs runs={block.runs} /></h5>
      );
    case "text":
      return <p><Runs runs={block.runs} /></p>;
    case "list": {
      const items = block.items.map((runs, i) => (
        <li key={i} className={block.style === "check" ? "flex gap-2.5" : "pl-1"}>
          {block.style === "check" && <span aria-hidden="true" className="mt-[0.3em] h-3.5 w-3.5 shrink-0 rounded-[3px] border border-current" />}
          <span className="min-w-0"><Runs runs={runs} /></span>
        </li>
      ));
      if (block.style === "number") return <ol start={block.start} className="list-decimal space-y-1.5 pl-5">{items}</ol>;
      return <ul className={`space-y-1.5 ${block.style === "check" ? "" : "list-disc pl-5"}`}>{items}</ul>;
    }
    case "tip":
      return (
        <div className="space-y-2 rounded-lg border-l-[3px] border-forest bg-forest/[0.07] px-4 py-3">
          {block.paragraphs.map((runs, i) => <p key={i}><Runs runs={runs} /></p>)}
        </div>
      );
    case "copy":
      return <div className="whitespace-pre-wrap rounded-lg border-l-[3px] border-accent bg-ink/[0.05] px-4 py-3">{block.text}</div>;
    case "table":
      return (
        <div className="overflow-x-auto rounded-lg border border-sand">
          <table className="w-full min-w-max border-collapse text-left text-[0.92em]">
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className={i === 0 ? "bg-forest text-cream" : "border-t border-sand"}>
                  {row.map((cell, c) =>
                    i === 0 ? <th key={c} scope="col" className="max-w-64 px-3 py-2 font-semibold"><Runs runs={cell} /></th> : <td key={c} className="max-w-64 px-3 py-2 align-top"><Runs runs={cell} /></td>,
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "lines":
      return (
        <div aria-hidden="true" className="pt-1">
          {Array.from({ length: block.count }, (_, i) => <div key={i} className="h-7 border-b border-dust/40" />)}
        </div>
      );
  }
}
