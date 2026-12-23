import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import { Tv } from "@/components/Tv";
import { me } from "@/content";
import "./globals.css";

const font = Inter_Tight({ subsets: ["latin"], display: "swap" });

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
    <html lang="en" className={font.className} suppressHydrationWarning>
      <body>
        {/* Before first paint: with scripts on, the TV takes over from the document. */}
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.mode="tv"` }} />
        <Tv font={font.style.fontFamily} />
        <div className="document">{children}</div>
      </body>
    </html>
  );
}
