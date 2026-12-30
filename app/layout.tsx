import type { Metadata, Viewport } from "next";
import "./globals.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "Pagecraft",
  manifest: basePath + "/manifest.webmanifest",
  icons: {
    icon: [
      { url: basePath + "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: basePath + "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: basePath + "/pagecraft-192.png",
  },
  applicationName: "Pagecraft",
  description: "Build responsive websites visually — tokens, gradients, custom CSS, animation — and export clean HTML, CSS and React.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#6750A4",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400..700,0..1,0&display=block" />
      </head>
      <body>{children}</body>
    </html>
  );
}
