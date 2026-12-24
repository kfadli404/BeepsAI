import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Beeps AI", description: "Asisten AI pemburu situs tiruan merek lokal" };

const nav = [
  ["/", "Beranda"],
  ["/dashboard", "Patroli"],
  ["/review", "Review"],
  ["/inbox", "Inbox"],
  ["/brand", "Brand Vault"],
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b bg-white">
          <nav className="mx-auto flex max-w-5xl gap-4 p-4 text-sm">
            <span className="font-bold">Beeps AI</span>
            {nav.map(([href, label]) => (
              <Link key={href} href={href} className="text-slate-600 hover:text-slate-900">
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-5xl p-4">{children}</main>
      </body>
    </html>
  );
}
