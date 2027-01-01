import React, { useMemo, useState } from 'react';
import { Copy, Check, CornerDownLeft, Search, BookOpen, Layers, Box, Cpu } from 'lucide-react';
import {
  ENTITY_FIELDS,
  ENUM_DOCS,
  type ApiDocEntry,
  type EnumDocEntry,
} from '../python';

export interface ApiReferencePanelProps {
  docs: ApiDocEntry[];
  onInsertSnippet: (snippet: string) => void;
}

type DocFilter =
  | 'All'
  | 'Guide'
  | 'Enums'
  | 'BotEntity'
  | 'Sensors'
  | 'Movement'
  | 'Manipulation'
  | 'Construction'
  | 'Combat'
  | 'Bot State'
  | 'Utility';

const FILTER_TABS: DocFilter[] = [
  'All',
  'Guide',
  'Enums',
  'BotEntity',
  'Sensors',
  'Movement',
  'Manipulation',
  'Construction',
  'Combat',
  'Bot State',
  'Utility',
];

export const ApiReferencePanel: React.FC<ApiReferencePanelProps> = ({
  docs,
  onInsertSnippet,
}) => {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<DocFilter>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  const filteredEnums = useMemo<EnumDocEntry[]>(() => {
    if (activeFilter !== 'All' && activeFilter !== 'Enums') return [];
    if (!q) return ENUM_DOCS;
    return ENUM_DOCS.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q)
        )
    );
  }, [activeFilter, q]);

  const showGuide =
    (activeFilter === 'All' || activeFilter === 'Guide') &&
    (!q || 'guide enum quick start coordinates blocking help autocomplete'.includes(q));

  const showEntity =
    (activeFilter === 'All' || activeFilter === 'BotEntity') &&
    (!q ||
      'botentity radar entity fields attributes'.includes(q) ||
      ENTITY_FIELDS.some(
        (f) => f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
      ));

  const groupedDocs = useMemo(() => {
    if (activeFilter === 'Guide' || activeFilter === 'Enums' || activeFilter === 'BotEntity') {
      return [];
    }
    const filtered = docs.filter((d) => {
      if (activeFilter !== 'All' && d.category !== activeFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.signature.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.params.some(
          (p) => p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q)
        )
      );
    });

    const groups = new Map<string, ApiDocEntry[]>();
    for (const item of filtered) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [docs, activeFilter, q]);

  const handleCopy = (id: string, text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const hasResults =
    showGuide || showEntity || filteredEnums.length > 0 || groupedDocs.length > 0;

  return (
    <div className="api-panel">
      <div className="api-search-row">
        <Search size={14} color="#64748b" />
        <input
          type="text"
          className="api-search-input"
          placeholder="Search Enums, functions, BotEntity fields (Resources, radar, build...)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="api-filter-pills" role="tablist" aria-label="Documentation sections">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeFilter === tab}
            className={`api-pill ${activeFilter === tab ? 'active' : ''}`}
            onClick={() => setActiveFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {!hasResults && (
        <div style={{ color: '#64748b', fontSize: 12 }}>
          No documentation entries matched &ldquo;{query}&rdquo;.
        </div>
      )}

      {showGuide && (
        <div className="api-guide-card">
          <div className="api-guide-title">
            <BookOpen size={14} color="#22d3ee" />
            <span>AresCode Python Reference — Enums &amp; Blocking Commands</span>
          </div>
          <ul className="api-guide-list">
            <li>
              <strong>Enums Everywhere (No Magic Strings):</strong> Pass typed Enums like{' '}
              <code>Resources.TitaniumOre</code>, <code>Buildings.Converter</code>,{' '}
              <code>Bots.Shooter</code>, or <code>Enemies.Any</code>. Comparisons like{' '}
              <code>get_cargo() == Resources.TitaniumOre</code> and{' '}
              <code>enemy.type == Enemies.AlienWasp</code> are strongly typed.
            </li>
            <li>
              <strong>Blocking vs Instant Calls:</strong> World actions (<code>goto</code>,{' '}
              <code>grab</code>, <code>drop</code>, <code>recharge</code>, <code>build</code>,{' '}
              <code>wait</code>) automatically yield until finished — write normal{' '}
              <code>while True:</code> loops without <code>async/await</code>.
            </li>
            <li>
              <strong>Autocomplete &amp; Console Help:</strong> Type <code>Resources.</code> or
              press <code>Ctrl+Space</code> in the editor for live completion, or run{' '}
              <code>help(Resources)</code> / <code>help(radar)</code> in the Test Console.
            </li>
          </ul>
        </div>
      )}

      {filteredEnums.length > 0 && (
        <div>
          <div className="api-category-title">
            <Layers size={12} />
            <span>Enums (Pre-Imported Globals)</span>
          </div>
          {filteredEnums.map((enumDoc) => (
            <div key={enumDoc.name} className="api-card">
              <div className="api-card-top">
                <div className="api-sig-group">
                  <span className="api-enum-badge">ENUM</span>
                  <span className="api-sig">{enumDoc.name}</span>
                  <span className="api-summary-inline">— {enumDoc.summary}</span>
                </div>
                <div className="api-actions">
                  <button
                    type="button"
                    className="api-mini-btn"
                    onClick={() => handleCopy(`enum-${enumDoc.name}`, enumDoc.example)}
                    title="Copy example"
                  >
                    {copiedId === `enum-${enumDoc.name}` ? (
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
                </div>
              </div>
              <div className="api-desc">{enumDoc.description}</div>

              <div className="api-enum-members">
                {enumDoc.members.map((m) => {
                  const fullRef = `${enumDoc.name}.${m.name}`;
                  return (
                    <div key={m.name} className="api-enum-row">
                      <button
                        type="button"
                        className="api-enum-chip"
                        onClick={() => onInsertSnippet(fullRef)}
                        title={`Insert ${fullRef} into editor`}
                      >
                        {fullRef}
                      </button>
                      {m.meta && <span className="api-meta-tag">{m.meta}</span>}
                      <span className="api-enum-desc">{m.description}</span>
                    </div>
                  );
                })}
              </div>

              {enumDoc.example && <pre className="api-example">{enumDoc.example}</pre>}
            </div>
          ))}
        </div>
      )}

      {showEntity && (
        <div>
          <div className="api-category-title">
            <Box size={12} />
            <span>BotEntity (Returned by radar / radar_all)</span>
          </div>
          <div className="api-card">
            <div className="api-desc">
              Every call to <code>radar(...)</code> returns a typed <code>BotEntity</code> object
              (or <code>None</code>). Pass it directly to <code>goto(entity)</code> or{' '}
              <code>aim(entity)</code>, or inspect its typed properties:
            </div>
            <div className="api-param-table">
              {ENTITY_FIELDS.map((f) => (
                <div key={f.name} className="api-param-row">
                  <code className="api-param-name">.{f.name}</code>
                  <code className="api-param-type">{f.type}</code>
                  <span className="api-param-desc">{f.description}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {groupedDocs.map(([category, items]) => (
        <div key={category}>
          <div className="api-category-title">
            <Cpu size={12} />
            <span>{category}</span>
          </div>
          {items.map((entry) => (
            <div key={entry.name} className="api-card">
              <div className="api-card-top">
                <div className="api-sig-group">
                  <span className={`api-mode-badge ${entry.blocking ? 'blocking' : 'instant'}`}>
                    {entry.blocking ? 'BLOCKING' : 'INSTANT'}
                  </span>
                  <span className="api-sig">{entry.signature}</span>
                </div>
                <div className="api-actions">
                  <button
                    type="button"
                    className="api-mini-btn"
                    onClick={() => handleCopy(entry.name, entry.example || entry.signature)}
                    title="Copy example to clipboard"
                  >
                    {copiedId === entry.name ? (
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

              {entry.params.length > 0 && (
                <div className="api-param-table">
                  {entry.params.map((p) => (
                    <div key={p.name} className="api-param-row">
                      <code className="api-param-name">
                        {p.name}
                        {p.default ? `=${p.default}` : ''}
                      </code>
                      <code className="api-param-type">{p.type}</code>
                      <span className="api-param-desc">{p.description}</span>
                    </div>
                  ))}
                </div>
              )}

              {entry.notes && <div className="api-note">{entry.notes}</div>}
              {entry.example && <pre className="api-example">{entry.example}</pre>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};
