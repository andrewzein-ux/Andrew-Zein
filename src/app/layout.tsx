import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Heathrow Flight Path Tracker",
  description: "Find out when Heathrow arrivals will fly over your house",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
