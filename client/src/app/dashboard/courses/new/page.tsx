import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageWorking } from "@/components/ui/working";
import { getCurrentUser } from "@/lib/auth";
import { getMyStore, getProPlan, getTeaching } from "@/lib/data";
import { CoursePitch } from "../course-pitch";
import { accessOptions } from "../options";
import { NewCourseForm } from "./new-course-form";

export const metadata: Metadata = { title: "New course" };

export default function NewCoursePage() {
  return (
    <Suspense fallback={<PageWorking className="h-96" />}>
      <NewCourse />
    </Suspense>
  );
}

async function NewCourse() {
  await getCurrentUser();
  const [teaching, pro, store] = await Promise.all([getTeaching(), getProPlan(), getMyStore()]);
  if (!teaching.allowed) return <CoursePitch open={Boolean(pro?.open)} ended={teaching.until !== null} />;
  if (!store) redirect("/dashboard/courses");
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/dashboard/courses" className="text-sm font-semibold text-accent">← Courses</Link>
      <h1 className="font-display mt-3 text-[1.9rem] font-medium leading-tight tracking-tight sm:text-[2.2rem]">New course</h1>
      <p className="mt-1.5 text-dust">Only you can see it until you publish. You can change all of this later.</p>
      <NewCourseForm options={await accessOptions()} />
    </div>
  );
}
