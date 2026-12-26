"use client";

import { useState } from "react";

type Idea = [kind: "Service" | "Digital product", title: string, price: string];
const TOPICS: { name: string; ideas: [Idea, Idea, Idea, Idea] }[] = [
  { name: "Designers", ideas: [
    ["Service", "Logo and brand kit for a new business", "₦85,000"],
    ["Digital product", "Church programme and flyer templates", "₦3,500"],
    ["Service", "A month of social media designs", "₦60,000"],
    ["Digital product", "Menu templates for restaurants and lounges", "₦5,000"]] },
  { name: "Photographers", ideas: [
    ["Service", "Studio headshots for a small team", "₦70,000"],
    ["Digital product", "Phone photo presets for dark skin", "₦5,000"],
    ["Service", "Edit 20 product photos in 48 hours", "₦30,000"],
    ["Digital product", "Stock photos of Lagos street life", "₦12,000"]] },
  { name: "Teachers", ideas: [
    ["Service", "Four weeks of private Maths lessons online", "₦40,000"],
    ["Digital product", "WAEC English practice questions with answers", "₦2,000"],
    ["Service", "Read and mark a university application essay", "₦15,000"],
    ["Digital product", "First-term lesson notes for busy teachers", "₦3,500"]] },
  { name: "Developers", ideas: [
    ["Service", "A one-page website, live in five days", "₦150,000"],
    ["Digital product", "Paystack starter kit for new projects", "₦20,000"],
    ["Service", "Find and fix one stubborn bug", "₦25,000"],
    ["Digital product", "Portfolio site template for junior developers", "₦8,000"]] },
  { name: "Musicians", ideas: [
    ["Service", "Mix and master one song", "₦50,000"],
    ["Digital product", "Log drum and shekere loops", "₦8,000"],
    ["Service", "A custom beat from your voice note", "₦75,000"],
    ["Digital product", "Choir arrangements with sol-fa", "₦2,500"]] },
  { name: "Fashion", ideas: [
    ["Service", "A bridal styling session over video call", "₦35,000"],
    ["Digital product", "Ankara two-piece, sizes 6 to 22, ready to cut", "₦4,000"],
    ["Service", "Turn your sketch into a cutting pattern", "₦20,000"],
    ["Digital product", "Order and delivery tracker for tailors", "₦2,500"]] },
  { name: "Food", ideas: [
    ["Service", "Plan the menu and budget for your owambe", "₦45,000"],
    ["Digital product", "Costing sheet for small chops and trays", "₦1,500"],
    ["Service", "A seven-day meal plan made for you", "₦15,000"],
    ["Digital product", "Food label templates, ready for print", "₦3,000"]] },
  { name: "Consultants", ideas: [
    ["Service", "One-hour pricing review for your business", "₦50,000"],
    ["Digital product", "Stock and debtors sheet for a small shop", "₦2,500"],
    ["Service", "Write your company profile", "₦60,000"],
    ["Digital product", "Staff offer letter and handbook templates", "₦10,000"]] },
];

/** "What do you do?" → four things that person could charge for */
export function Ideas() {
  const [at, setAt] = useState(0);
  const topic = TOPICS[at]!;
  return (
    <div className="grid gap-8 lg:grid-cols-[14rem_1fr] lg:gap-14">
      <div role="group" aria-label="What do you do?" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-0">
        {TOPICS.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={at === i} onClick={() => setAt(i)} className={`h-11 shrink-0 rounded-full px-5 text-left font-medium transition-colors lg:h-auto lg:rounded-none lg:border-l-2 lg:py-2.5 lg:text-lg ${at === i ? "bg-night text-white dark:bg-brand lg:border-brand lg:bg-transparent! lg:text-night" : "bg-mist text-slate-ink hover:text-night lg:border-ice lg:bg-transparent"}`}>{t.name}</button>
        ))}
      </div>
      <ul aria-live="polite" className="divide-y divide-ice border-y border-ice">
        {topic.ideas.map(([kind, title, price], i) => (
          <li key={topic.name + i} className="grid animate-[pop_.4s_ease-out_both] grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 sm:py-6" style={{ animationDelay: `${i * 60}ms` }}>
            <span className="font-headline text-2xl leading-tight text-night sm:text-[1.75rem]">{title}</span>
            <span className="tabular font-headline text-2xl text-night sm:text-[1.75rem]">{price}</span>
            <span className="text-slate-ink">{kind}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
