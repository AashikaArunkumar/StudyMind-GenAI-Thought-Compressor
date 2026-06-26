import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import { FocusProvider } from "@/context/FocusContext";

const inter = Inter({
  subsets: ["latin"],
  variable: '--font-sans',
});

const serif = Playfair_Display({
  subsets: ["latin"],
  variable: '--font-serif',
});

export const metadata: Metadata = {
  title: "StudyMind | Agentic Learning",
  description: "AI-Powered Personal Learning Assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body className="bg-[#0b0f14] text-white">
        <FocusProvider>
          <div className="flex h-screen">
            <Sidebar />
            <main className="flex-1 overflow-auto p-8 ml-64">
              {children}
            </main>
          </div>
        </FocusProvider>
      </body>
    </html>
  );
}
