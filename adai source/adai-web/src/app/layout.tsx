import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ADAI - AI Video Ad Creator",
  description: "Create production-ready AI video ad prompts through guided conversation",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`}>
        <RootErrorBoundary>{children}</RootErrorBoundary>
      </body>
    </html>
  );
}
