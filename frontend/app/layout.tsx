import type { Metadata } from "next";
import { Google_Sans } from "next/font/google";
import "./globals.css";

// No `weight` -> loads the variable font, so every weight (400-700) used by
// Tailwind classes (font-medium, font-semibold, ...) renders properly.
const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin"],
  adjustFontFallback: false
});

export const metadata: Metadata = {
  title: "Medical RAG Chatbot",
  description: "Local RAG chatbot over uploaded symptom PDFs",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${googleSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
