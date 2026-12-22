import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DiaryProvider } from "@/context/DiaryContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "MakanPaDia. — Semua sedap kome, rugi tak simpan!",
  description:
    "Tuko tiap gambo makan kome jadi buku memori pelekat yang kemas & comel.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#e07a5f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="antialiased">
        <DiaryProvider>
          <AppShell>{children}</AppShell>
        </DiaryProvider>
      </body>
    </html>
  );
}
