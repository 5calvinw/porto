import type { Metadata, Viewport } from "next";
import { Inter_Tight, Jersey_15 } from "next/font/google";
import { Tv } from "@/components/Tv";
import { me } from "@/content";
import "./globals.css";

const text = Inter_Tight({ subsets: ["latin"], display: "swap" });
const title = Jersey_15({ subsets: ["latin"], weight: "400", display: "swap", variable: "--title" });
// Outside the component so the TV sees the same object on every render.
const fonts = { title: title.style.fontFamily, text: text.style.fontFamily };

export const metadata: Metadata = {
  title: { default: me.name, template: `%s | ${me.name}` },
  description: me.bio,
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${text.className} ${title.variable}`} suppressHydrationWarning>
      <body>
        {/* Before first paint: with scripts on, the TV takes over from the document. */}
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.mode="tv"` }} />
        <Tv fonts={fonts} />
        <div className="document">{children}</div>
      </body>
    </html>
  );
}
