export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: 640, lineHeight: 1.5 }}>
      <h1>Cinder Haus — HeyGen MCP</h1>
      <p>
        This is a Model Context Protocol server. It speaks Streamable HTTP at{" "}
        <code>/api/mcp</code>.
      </p>
      <p>
        Register the full URL in your MCP client (Claude desktop → Settings → Connectors).
      </p>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Built as a case study for <em>Forging Your Own Knight</em>.
      </p>
    </main>
  );
}
