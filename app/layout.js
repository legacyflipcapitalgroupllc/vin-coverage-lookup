import "./globals.css";

export const metadata = {
  title: "VINClearance — Service Lane Coverage Clearinghouse",
  description:
    "Instant VIN-to-coverage lookup for the service lane: every warranty and protection product on the car, in one answer.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
