import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "E Tronic Admin",
  manifest: "/admin.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "E Tronic", statusBarStyle: "black-translucent" },
  icons: { apple: "/admin-apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  viewportFit: "cover",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
