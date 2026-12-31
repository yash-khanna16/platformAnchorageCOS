import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./theme/fonts.css";
import "./theme/library-dark.css";
import favicon from "@/app/favicon.png";
import Analytics from "./components/Analytics";
import LibraryColours from "./theme/LibraryColours";
import { startTheme } from "./theme/startTheme";
import { startMenu } from "@/lib/startMenu";

// Only for the few texts outside the pages, so it is not fetched before one of them is shown.
const inter = Inter({ subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: { default: "Anchorage", template: "%s | Anchorage" },
  description: "Food, services and check-in at Anchorage, Delhi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href={favicon.src} />
        <script dangerouslySetInnerHTML={{ __html: startTheme }} />
        <link rel="preload" href="/fonts/montserrat-v31-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: startMenu }} />
      </head>
      <body className={inter.className}>
        <Analytics />
        <LibraryColours>{children}</LibraryColours>
      </body>
    </html>
  );
}
