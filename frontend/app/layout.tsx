import "./globals.css";
import Link from "next/link";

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
        <div className="shell">
          <aside className="sidebar">
            <div className="brand"><span className="dot" />BLIP</div>
            <nav className="nav">
              <Link className="active" href="/">Dashboard</Link>
              <Link href="/">Decisions</Link>
              <Link href="/frameworks">Frameworks</Link>
              <Link href="/">Reports</Link>
              <Link href="/">Settings</Link>
            </nav>
            <div className="sidebar-foot">
              Evidence over opinion.<br />
              MVP v0.1
            </div>
          </aside>
          <main className="main">
            <div className="container">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
