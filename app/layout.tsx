import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { RTL_LOCALES } from "@/lib/i18n/vocab";
import { ProfileProvider } from "@/app/dashboard/ProfileContext";
import GlobalNav from "@/app/components/GlobalNav";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LancerMents",
  description: "Tactical Configuration Blueprint",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F2F6" },
    { media: "(prefers-color-scheme: dark)", color: "#120D11" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const dir = RTL_LOCALES.includes(locale) ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`dark ${sans.variable} ${mono.variable}`}
    >
      <body className="bg-canvas text-primary-text transition-colors duration-300">
        <NextIntlClientProvider>
          <ProfileProvider>
            <GlobalNav />
            {children}
          </ProfileProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
