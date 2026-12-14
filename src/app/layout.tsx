import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital LEAP | Limkokwing Internship Management System",
  description:
    "Centralized platform for student registration, internship applications, placements, supervision, visitations, assessments, and management reporting.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

