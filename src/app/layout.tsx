import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pitchwire PubNub Collaboration Prototype",
  description: "Realtime collaborative press release review room prototype"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
