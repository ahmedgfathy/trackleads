import type { Metadata } from "next";
import { LanguageProvider } from "@/lib/i18n/provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Track Leads",
  description: "Track Every Lead. Close More Deals. — Lead Management & Sales Tracking Platform",
};

const bootScript = `(function(){try{var l=localStorage.getItem('tl-lang');if(l==='ar'||l==='en'){document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';}}catch(e){}})();`;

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
        {/* Apply saved language/direction before first paint */}
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
