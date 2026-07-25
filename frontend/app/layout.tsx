import "./globals.css";
import AppShell from "@/components/app-shell";

export const metadata = {
  title: "BLIP",
  description: "Business Location Intelligence Platform"
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
