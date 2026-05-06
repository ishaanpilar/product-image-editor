import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ecom Photomeister — AI product photo studio",
  description:
    "Drop a photo, get a clean studio-grade product shot. Auto cutout, auto color, batch export. Runs locally in your browser.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
