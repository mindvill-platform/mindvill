import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Newsreader } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";

const sans = Libre_Franklin({ variable: "--font-ui", subsets: ["latin", "latin-ext"] });

// Headlines: a serif cut from the same cloth as the logo
const serif = Newsreader({ variable: "--font-serif-face", subsets: ["latin", "latin-ext"], axes: ["opsz"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${brand.name}: ${brand.tagline.charAt(0).toLowerCase()}${brand.tagline.slice(1)}`,
    template: `%s · ${brand.name}`,
  },
  description:
    "Sell your digital products and services from one simple store. Set your price in naira, share your link, and get paid to your bank account.",
};

export const viewport: Viewport = {
  themeColor: "#0b1230",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script adds data-theme before React starts
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
