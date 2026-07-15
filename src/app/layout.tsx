import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MoneyDuck",
  description: "Personal finance jars, wishes, goose account, and success diary.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
