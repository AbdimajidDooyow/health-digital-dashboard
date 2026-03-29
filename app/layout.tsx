import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Health Digital Dashboard",
  description: "Mini digital health dashboard setup for NGO data workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
