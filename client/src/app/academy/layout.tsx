import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

// For people without an account. Anyone signed in is sent to the same page in the dashboard (lib/supabase/proxy.ts).
export default function AcademyLayout({ children }: LayoutProps<"/academy">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      <MarketingNav academy />
      <main className="flex-1 overflow-x-clip">{children}</main>
      <MarketingFooter />
    </div>
  );
}
