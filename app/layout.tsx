export const metadata = {
  title: "Cinder Haus — HeyGen MCP",
  description: "MCP server exposing HeyGen video generation.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
