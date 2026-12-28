import type { Metadata } from "next";
import { Anton, Inter, Montserrat, Oswald } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const oswald = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: "900",
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RawFrame — Anti-AI Hybrid YouTube Thumbnail Studio",
  description:
    "Studio-grade thumbnails in 60 seconds that never look like AI slop.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${anton.variable} ${oswald.variable} ${montserrat.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground flex flex-col selection:bg-accent/30 selection:text-foreground">
        {children}
      </body>
    </html>
  );
}
