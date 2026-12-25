"use client";

import { useState } from "react";

type Idea = { kind: string; title: string; price: string };
const TOPICS: { name: string; ideas: [Idea, Idea, Idea] }[] = [
  { name: "Teaching", ideas: [
    { kind: "Workbook", title: "WAEC English practice questions, with answers", price: "₦2,000" },
    { kind: "Printable", title: "Yoruba, Igbo and Hausa alphabet cards for kids", price: "₦1,500" },
    { kind: "Lesson notes", title: "First-term Basic Science notes for busy teachers", price: "₦3,500" }] },
  { name: "Cooking", ideas: [
    { kind: "Spreadsheet", title: "Costing sheet for small chops and party trays", price: "₦1,500" },
    { kind: "Recipe book", title: "30 soups from across West Africa", price: "₦3,000" },
    { kind: "Planner", title: "A month of family meals from one market run", price: "₦2,000" }] },
  { name: "Fashion", ideas: [
    { kind: "Pattern", title: "Ankara two-piece, sizes 6 to 22, ready to cut", price: "₦4,000" },
    { kind: "Guide", title: "How to take measurements over WhatsApp", price: "₦1,500" },
    { kind: "Template", title: "Order form and delivery tracker for tailors", price: "₦2,500" }] },
  { name: "Crafts", ideas: [
    { kind: "Pattern", title: "Crochet a bucket hat in one weekend", price: "₦2,000" },
    { kind: "Guide", title: "Bead bags for beginners, with a photo for every step", price: "₦3,000" },
    { kind: "Supplier list", title: "Where to buy yarn and beads in Lagos, Accra and Nairobi", price: "₦1,000" }] },
  { name: "Design", ideas: [
    { kind: "Templates", title: "Church programme and flyer pack", price: "₦3,500" },
    { kind: "Presets", title: "Phone photo presets made for dark skin", price: "₦2,500" },
    { kind: "Templates", title: "CV templates that open on a phone", price: "₦1,500" }] },
  { name: "Music", ideas: [
    { kind: "Drum kit", title: "Log drums and shekere loops", price: "₦8,000" },
    { kind: "Sheet music", title: "Choir arrangements with sol-fa", price: "₦2,000" },
    { kind: "Guide", title: "Talking drum basics for beginners", price: "₦3,000" }] },
  { name: "Business", ideas: [
    { kind: "Checklist", title: "Registering a business with CAC, step by step", price: "₦2,000" },
    { kind: "Spreadsheet", title: "Stock and debtors book for a small shop", price: "₦2,500" },
    { kind: "Scripts", title: "WhatsApp replies for customers who say “last price?”", price: "₦1,000" }] },
  { name: "Tech", ideas: [
    { kind: "Guide", title: "Excel for your first office job", price: "₦3,000" },
    { kind: "Workbook", title: "Learn Python with Nigerian examples", price: "₦5,000" },
    { kind: "Templates", title: "Portfolio pages for new developers", price: "₦4,000" }] },
];

/** "What do you know?" → three things that person could sell */
export function Ideas() {
  const [at, setAt] = useState(0);
  const topic = TOPICS[at]!;
  return (
    <div>
      <div role="group" aria-label="What do you know about?" className="flex flex-wrap justify-center gap-2.5">
        {TOPICS.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={at === i} onClick={() => setAt(i)} className={`h-11 rounded-full border px-5 font-medium transition-colors ${at === i ? "border-white bg-white text-night" : "border-white/25 text-white hover:border-white/70"}`}>{t.name}</button>
        ))}
      </div>
      <ul aria-live="polite" className="mt-10 grid gap-5 md:grid-cols-3">
        {topic.ideas.map((idea, i) => (
          <li key={topic.name + i} className="flex min-h-52 animate-[pop_.4s_ease-out_both] flex-col rounded-3xl border border-white/12 bg-white/[.06] p-6" style={{ animationDelay: `${i * 80}ms` }}>
            <span className="text-sm font-medium text-teal">{idea.kind}</span>
            <span className="mt-2 font-headline text-2xl font-bold leading-snug">{idea.title}</span>
            <span className="mt-auto pt-5 text-white/65">Could sell for <strong className="font-headline text-lg text-white">{idea.price}</strong></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
