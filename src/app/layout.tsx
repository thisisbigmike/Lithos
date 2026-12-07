import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { ToastProvider } from "@/components/toast";
import { WalletProviders } from "@/components/wallet/wallet-providers";
import "./globals.css";

// Archivo's width axis gives the expanded (112%) headlines in the Summit design.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: Solana token reports you can trust`, template: `%s · ${BRAND.name}` },
  description: BRAND.tagline,
};

// Runs before paint so a saved light theme never flashes dark. Dark is the default.
const THEME_SCRIPT = `try{var t=localStorage.getItem("ck-theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={`${archivo.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Wallet extensions inject their own scripts into <head>; don't flag that as a hydration error. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} suppressHydrationWarning />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <ToastProvider>
          {/* Wallet and account session for the whole app. The public pages wrap themselves in the
              site header and footer ((site)/layout.tsx); the dashboard has its own app shell. */}
          <WalletProviders>{children}</WalletProviders>
        </ToastProvider>
      </body>
    </html>
  );
}
