import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrackLeads",
  description: "Track and manage your leads — CRM",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* Google Fonts CDN: Roboto for English, Cairo for Arabic */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Cairo:wght@400;600;700&display=swap"
        />
        {children}
      </body>
    </html>
  );
}
