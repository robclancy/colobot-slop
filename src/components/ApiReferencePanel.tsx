import React, { useMemo, useState } from 'react';
import { Copy, Check, CornerDownLeft, Search } from 'lucide-react';
import type { ApiDocEntry } from '../python';

export interface ApiReferencePanelProps {
  docs: ApiDocEntry[];
  onInsertSnippet: (snippet: string) => void;
}

export const ApiReferencePanel: React.FC<ApiReferencePanelProps> = ({
  docs,
  onInsertSnippet,
}) => {
  const [query, setQuery] = useState('');
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const groupedDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? docs.filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            d.signature.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q) ||
            d.description.toLowerCase().includes(q)
        )
      : docs;

    const groups = new Map<string, ApiDocEntry[]>();
    for (const item of filtered) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [docs, query]);

  const handleCopy = (entry: ApiDocEntry) => {
    const text = entry.example || entry.signature;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {
        // Ignore clipboard permission errors
      });
    }
    setCopiedName(entry.name);
    window.setTimeout(() => {
      setCopiedName((prev) => (prev === entry.name ? null : prev));
    }, 1500);
  };

  return (
    <div className="api-panel">
      <div className="api-search-row">
        <Search size={14} color="#64748b" />
        <input
          type="text"
          className="api-search-input"
          placeholder="Filter Python Bot API (radar, goto, grab, build, fire...)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {groupedDocs.length === 0 ? (
        <div style={{ color: '#64748b', fontSize: 12 }}>
          No API functions matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        groupedDocs.map(([category, items]) => (
          <div key={category}>
            <div className="api-category-title">{category}</div>
            {items.map((entry) => (
              <div key={entry.name} className="api-card">
                <div className="api-card-top">
                  <span className="api-sig">{entry.signature}</span>
                  <div className="api-actions">
                    <button
                      type="button"
                      className="api-mini-btn"
                      onClick={() => handleCopy(entry)}
                      title="Copy example to clipboard"
                    >
                      {copiedName === entry.name ? (
                        <>
                          <Check size={11} color="#10b981" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={11} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="api-mini-btn"
                      onClick={() => onInsertSnippet(entry.example || entry.signature)}
                      title="Insert example into active bot script"
                    >
                      <CornerDownLeft size={11} />
                      <span>Insert</span>
                    </button>
                  </div>
                </div>
                <div className="api-desc">{entry.description}</div>
                {entry.example && <pre className="api-example">{entry.example}</pre>}
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
};
