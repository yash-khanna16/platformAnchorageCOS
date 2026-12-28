import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./theme/library-dark.css";
import favicon from "@/app/favicon.png";
import Analytics from "./components/Analytics";
import LibraryColours from "./theme/LibraryColours";
import { startTheme } from "./theme/startTheme";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Anchorage", template: "%s | Anchorage" },
  description: "Contactless Ordering System (COS) for Anchorage",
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,100..900;1,100..900&display=swap"
          rel="stylesheet"
        />
        
      </head>
      <body className={inter.className}>
        <Analytics />
        <LibraryColours>{children}</LibraryColours>
      </body>
    </html>
  );
}
