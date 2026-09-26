import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "OtelPanel — Otel operasyonunda daha az karmaşa",
  description: "OtelPanel; bağımsız ve orta ölçekli oteller için rezervasyon, ön büro, folio ve housekeeping işlerini tek yerde toplayan sade bir PMS.",
  ...(siteUrl ? {
    metadataBase: new URL(siteUrl),
    alternates: { canonical: "/" },
    openGraph: {
      title: "OtelPanel — Otel operasyonunda daha az karmaşa",
      description: "Bağımsız ve orta ölçekli oteller için sade PMS.",
      url: siteUrl,
      siteName: "OtelPanel",
      locale: "tr_TR",
      type: "website",
    },
  } : { robots: { index: false, follow: false } }),
  icons: { icon: "/brand/otelpanel-mark.svg" },
};

export const viewport: Viewport = { themeColor: "#f5f4ef" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="tr"><body>{children}</body></html>;
}
