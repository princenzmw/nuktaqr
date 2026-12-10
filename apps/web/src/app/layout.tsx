import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NuktaQR — Open-Source Dynamic QR & Digital Business Card Platform",
  description:
    "Self-hostable 1:1 open-source QR platform with 32 solutions, custom QR studio, analytics, bulk management, wallet passes, and MCP server.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
