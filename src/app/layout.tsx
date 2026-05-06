import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Product Image Editor",
  description: "DSLR-quality product image cleanup, cutout, square crop and PNG export.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
