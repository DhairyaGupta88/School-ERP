import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "School ERP | Local Independent School Management",
  description: "Simple, independent School ERP with auto-save to computer, classes & sections, student records, attendance, flexible fees, and Excel/CSV backups.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full bg-slate-50 antialiased">
      <body className="h-full overflow-hidden text-slate-900 bg-slate-50 font-sans">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
