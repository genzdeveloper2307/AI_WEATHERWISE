const inline = (text) => text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

// Renders the AI text safely (no HTML injection) with light structure: headings, bullets, bold.
export default function Recommendation({ text }) {
  return (
    <div className="ai-text">
      {text.split('\n').map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div className="ai-gap" key={i} />;
        const head = line.match(/^#{1,4}\s*(.+)$/) || line.match(/^\*\*(.+?)\*\*:?$/);
        if (head) return <h3 key={i}>{head[1].replace(/\*\*/g, '')}</h3>;
        const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
        if (item) return <p className="ai-item" key={i}><i aria-hidden="true" /><span>{inline(item[1])}</span></p>;
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}
