import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import Header from "@/components/Header";

export const metadata = {
  title: "Beeps AI",
  description: "Asisten AI pemburu situs tiruan merek lokal — demo simulasi, laporan wajib disetujui manusia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-page font-sans text-ink">
        <Header />
        <main className="mx-auto max-w-[1340px] px-5 pb-20 pt-10 sm:px-8">{children}</main>
      </body>
    </html>
  );
}
