import { PlayIcon } from "@/components/dashboard/icons";
import { ProPitch } from "@/components/dashboard/pro-pitch";

const POINTS = [
  "Build it from modules, chapters and pages, with text, video links, files and quizzes.",
  "Choose who gets in: free for everyone, a one-time price, your community, or buyers of a product.",
  "It shows in your store and in the Academy, and students pick up where they stopped.",
];

export function CoursePitch({ open, ended }: { open: boolean; ended: boolean }) {
  return <ProPitch icon={<PlayIcon />} title={ended ? "Go Pro again to add a course" : "Hosting a course is part of Pro"} points={POINTS} open={open} />;
}
