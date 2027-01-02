import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const metadata = {
  title: "Beeps AI — One Beep Ahead",
  description: "Bandingkan tautan dengan situs resmi merek dan periksa kemiripan nama domain sebelum bertransaksi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-page font-sans text-ink">{children}</body>
    </html>
  );
}
