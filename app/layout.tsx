import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Inter, Spline_Sans_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth/AuthProvider";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const splineSansMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-spline",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AetherScope — Deep Space Spectral Navigator",
  description:
    "Visualizador y analizador del espacio profundo en lienzo celeste abierto, potenciado por datos reales de telescopios espaciales (JWST, Hubble, Chandra, Gaia) a través de encuestas HiPS/CDS/ESA.",
  keywords: [
    "astronomy",
    "JWST",
    "Hubble",
    "Chandra",
    "Gaia",
    "Aladin Lite",
    "HiPS",
    "deep space",
    "celestial map",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
  themeColor: "#0C0D0F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`dark h-full w-full overflow-hidden bg-surface text-on-surface ${inter.variable} ${splineSansMono.variable}`}
    >
      <body className="h-full w-full overflow-hidden bg-surface text-on-surface antialiased font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
