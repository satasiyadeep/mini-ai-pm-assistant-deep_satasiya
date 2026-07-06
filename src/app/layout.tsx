import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mini AI Project Manager Assistant",
  description:
    "Paste meeting notes and get structured, filterable, editable tasks — extracted by an LLM.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
