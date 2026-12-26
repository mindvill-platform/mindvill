import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";

const sans = Instrument_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
});

// Display face for greetings and naira figures. SOFT rounds the serifs so it reads warm, not formal.
const display = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${brand.name}: ${brand.tagline.toLowerCase()}`,
    template: `%s · ${brand.name}`,
  },
  description:
    "Sell ebooks, templates, guides, music, presets and more to buyers across Africa. Get paid straight to your bank account.",
};

export const viewport: Viewport = {
  themeColor: "#315cff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script adds data-theme before React starts
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
