import { Bricolage_Grotesque } from "next/font/google";

/** Headlines on the home and sign-in pages. Only those pages load it. Unlike the other two, it has a ₦. */
export const headlineFont = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"], axes: ["opsz"] });
