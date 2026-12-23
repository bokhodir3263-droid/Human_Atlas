import React, { useMemo, useState } from 'react';
import { ChevronDown, Eye, EyeOff, MapPin, RotateCcw, Search, Undo2, X } from 'lucide-react';
import { MANIFEST, isMeshInScope, getLayerCountsForScope, searchStructures } from '../lib/anatomyGraph';
import { getLimbView, keepSide } from '../lib/limbViews';
import { LIMB_SIDES, REGION_OPTIONS, type LayerId, type ViewScope } from '../types/anatomy';

interface LayersPanelProps {
  scope: ViewScope;
  visibleLayers: Record<LayerId, boolean>;
  layerOpacity: Record<LayerId, number>;
  showAttachments: boolean;
  hiddenCount: number;
  isolated: boolean;
  canUndo: boolean;
  onChangeScope: (scope: ViewScope) => void;
  onSolo: (id: LayerId | null) => void;
  onToggleLayer: (layer: LayerId) => void;
  onChangeOpacity: (layer: LayerId, value: number) => void;
  onToggleAttachments: () => void;
  onSelectSearchResult: (kind: 'record' | 'mesh', id: string) => void;
  onUndo: () => void;
  onResetAll: () => void;
}

const LAYER_META: Array<{ id: LayerId; label: string; dotColor: string }> = [
  { id: 'bones', label: 'Bones', dotColor: '#C8BA9D' },
  { id: 'ligaments', label: 'Ligaments & joints', dotColor: '#ABA08A' },
  { id: 'cartilage', label: 'Cartilage', dotColor: '#9DBAC6' },
  { id: 'muscles', label: 'Muscles', dotColor: '#B05B5C' },
  { id: 'arteries', label: 'Arteries', dotColor: '#C53644' },
  { id: 'veins', label: 'Veins', dotColor: '#2F65AA' },
  { id: 'nerves', label: 'Nerves', dotColor: '#C98508' },
  { id: 'lymphatics', label: 'Lymphatics', dotColor: '#5C8D5A' },
  { id: 'organs', label: 'Organs', dotColor: '#A77266' },
];

export const LayersPanel: React.FC<LayersPanelProps> = ({
  scope,
  visibleLayers,
  layerOpacity,
  showAttachments,
  hiddenCount,
  isolated,
  canUndo,
  onChangeScope,
  onSolo,
  onToggleLayer,
  onChangeOpacity,
  onToggleAttachments,
  onSelectSearchResult,
  onUndo,
  onResetAll,
}) => {
  const [query, setQuery] = useState('');
  const [browse, setBrowse] = useState(false);
  const [system, setSystem] = useState<LayerId | 'all'>('all');
  const [side, setSide] = useState('all');
  const [limit, setLimit] = useState(50);
  const list = useMemo(
    () =>
      browse
        ? MANIFEST.structures
            .filter(
              (s) =>
                isMeshInScope(s.originalName, scope) &&
                (system === 'all' || s.layer === system) &&
                (side === 'all' || (s.sideStatus !== 'disputed' && s.side === side)) &&
                query
                  .toLowerCase()
                  .split(/\s+/)
                  .every((q) =>
                    (s.originalName + ' ' + (s.sideStatus === 'disputed' ? 'disputed' : s.side) + ' ' + s.layer)
                      .toLowerCase()
                      .includes(q),
                  ),
            )
            .sort(
              (a, b) =>
                Number(b.baseName.toLowerCase() === query.toLowerCase()) -
                  Number(a.baseName.toLowerCase() === query.toLowerCase()) || a.baseName.localeCompare(b.baseName),
            )
        : [],
    [browse, scope, system, side, query],
  );
  const results = useMemo(() => (browse ? [] : searchStructures(query)), [query, browse]);

  const layerCounts = useMemo(() => getLayerCountsForScope(scope), [scope]);
  const limbView = getLimbView(scope);
  const menuValue = limbView ? limbView.limb.scopes[limbView.limb.defaultSide] : scope;
  const getLayerCount = (id: LayerId) => layerCounts[id] ?? 0;

  const totalParts = useMemo(() => Object.values(layerCounts).reduce((acc, n) => acc + n, 0), [layerCounts]);

  return (
    <div className="space-y-3.5">
      {/* Region View Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="region-view-select"
          className="block text-xs font-medium text-atlas-muted"
        >
          Region view
        </label>
        <div className="relative">
          <select
            id="region-view-select"
            value={menuValue}
            onChange={(e) => onChangeScope(keepSide(e.target.value as ViewScope, scope))}
            style={{ WebkitAppearance: 'none', appearance: 'none' }}
            className="w-full appearance-none rounded-md border border-atlas-border bg-atlas-panel pl-2.5 pr-8 py-1.5 text-xs font-medium text-atlas-ink hover:border-atlas-ochre cursor-pointer transition-colors"
          >
            {REGION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-atlas-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
        </div>
        {limbView && (
          <div
            role="group"
            aria-label={`${limbView.limb.label} side`}
            className="grid grid-cols-3 gap-0.5 rounded-md border border-atlas-border bg-atlas-panel p-0.5"
          >
            {LIMB_SIDES.map((side) => {
              const active = side === limbView.side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => onChangeScope(limbView.limb.scopes[side])}
                  aria-pressed={active}
                  className={`rounded px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
                    active ? 'bg-atlas-ochre text-atlas-panel' : 'text-atlas-muted hover:text-atlas-ink'
                  }`}
                >
                  {side}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="subtabs">
        <button
          aria-pressed={!browse}
          onClick={() => {
            setBrowse(false);
            setQuery('');
          }}
        >
          Layers
        </button>
        <button
          aria-pressed={browse}
          onClick={() => {
            setBrowse(true);
            setQuery('');
          }}
        >
          Individual parts
        </button>
      </div>
      {/* Search box */}
      <div className="relative">
        <label htmlFor="anatomy-search" className="sr-only">
          Search structures by English name, Latin name, or abbreviation
        </label>
        <Search className="w-3.5 h-3.5 text-atlas-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="anatomy-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a part in 3D…"
          className="w-full rounded-md border border-atlas-border bg-atlas-panel pl-8 pr-7 py-1.5 text-xs text-atlas-ink placeholder:text-atlas-muted/80"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-atlas-muted hover:text-atlas-ink"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {results.length > 0 && (
          <ul className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-md border border-atlas-border bg-atlas-panel shadow-md divide-y divide-atlas-border/60">
            {results.map((r) => (
              <li key={`${r.kind}-${r.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSearchResult(r.kind, r.id);
                    setQuery('');
                  }}
                  className="w-full text-left px-2.5 py-2 hover:bg-atlas-panelSoft transition-colors"
                >
                  <div className="text-xs font-medium text-atlas-ink">{r.label}</div>
                  <div className="text-xs text-atlas-muted">{r.sublabel}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {browse ? (
        <div className="parts">
          <div className="filters">
            <select
              aria-label="System"
              value={system}
              onChange={(e) => {
                setSystem(e.target.value as LayerId | 'all');
                setLimit(50);
              }}
            >
              <option value="all">All systems</option>
              {LAYER_META.map((l) => (
                <option value={l.id} key={l.id}>
                  {l.label} ({getLayerCount(l.id)})
                </option>
              ))}
            </select>
            <select aria-label="Side" value={side} onChange={(e) => setSide(e.target.value)}>
              <option value="all">All sides</option>
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="midline">Unpaired</option>
            </select>
          </div>
          <div className="match-count">{list.length.toLocaleString('en-US')} parts</div>
          {list.slice(0, limit).map((m) => (
            <button key={m.originalName} onClick={() => onSelectSearchResult('mesh', m.originalName)}>
              <span>{m.baseName.includes('?') ? 'Unidentified mesh' : m.baseName}</span>
              <small>
                {m.sideStatus === 'disputed'
                  ? '? ' + m.originalName.slice(-2)
                  : m.side === 'midline'
                    ? '—'
                    : m.side}
              </small>
            </button>
          ))}
          {list.length > limit && <button onClick={() => setLimit(limit + 50)}>Show more</button>}
          {!list.length && <p>Try another region, system or side.</p>}
        </div>
      ) : (
        <>
          {/* Muscle Attachment Sites toggle */}
          <button
            type="button"
            onClick={onToggleAttachments}
            aria-pressed={showAttachments}
            className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
              showAttachments
                ? 'border-atlas-ochre bg-amber-50/70 text-atlas-ink'
                : 'border-atlas-border bg-atlas-panel text-atlas-ink hover:border-atlas-ochre'
            }`}
          >
            <span className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-atlas-ochre shrink-0" />
              <span>Attachments · left arm</span>
            </span>
            <span className="font-mono text-xs text-atlas-muted">{showAttachments ? 'ON' : 'OFF'}</span>
          </button>

          {/* Anatomical Layers & Opacity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-atlas-muted">Layers</span>
              <span className="text-xs font-mono text-atlas-muted">{totalParts.toLocaleString()} parts</span>
            </div>

            <div className="space-y-1.5">
              {LAYER_META.map(({ id, label, dotColor }) => {
                const count = getLayerCount(id);
                if (count === 0) return null;
                const on = visibleLayers[id];
                const op = layerOpacity[id];

                return (
                  <div
                    key={id}
                    className="rounded-md border border-atlas-border/80 bg-atlas-panel px-2.5 py-1.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleLayer(id)}
                        aria-pressed={on}
                        className="flex items-center gap-2 text-xs font-medium text-atlas-ink hover:text-atlas-ochreLink min-w-0"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: dotColor, opacity: on ? 1 : 0.3 }}
                        />
                        <span className={`truncate ${on ? '' : 'line-through text-atlas-muted'}`}>{label}</span>
                        <span className="text-xs font-mono text-atlas-muted shrink-0">({count})</span>
                      </button>
                      <button
                        type="button"
                        className="solo"
                        onClick={() =>
                          onSolo(Object.values(visibleLayers).filter(Boolean).length === 1 && on ? null : id)
                        }
                        aria-label={`Only ${label}`}
                      >
                        {Object.values(visibleLayers).filter(Boolean).length === 1 && on ? 'All' : 'Only'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLayer(id)}
                        aria-label={`${on ? 'Hide' : 'Show'} ${label}`}
                        className="text-atlas-muted hover:text-atlas-ink p-0.5 shrink-0"
                      >
                        {on ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {on && (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`opacity-${id}`} className="sr-only">
                          {label} opacity
                        </label>
                        <input
                          id={`opacity-${id}`}
                          type="range"
                          min={15}
                          max={100}
                          value={Math.round(op * 100)}
                          onChange={(e) => onChangeOpacity(id, Number(e.target.value) / 100)}
                          className="w-full h-1.5 accent-atlas-ochre cursor-pointer"
                        />
                        <span className="text-xs font-mono text-atlas-muted w-8 text-right">
                          {Math.round(op * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      {/* Undo / Reset */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-xs font-medium text-atlas-ink disabled:opacity-40 hover:border-atlas-ochre"
        >
          <Undo2 className="w-3.5 h-3.5" />
          Undo
        </button>
        <button
          type="button"
          onClick={onResetAll}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-xs font-medium text-atlas-ink hover:border-atlas-ochre"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset{hiddenCount > 0 || isolated ? ' *' : ''}
        </button>
      </div>

      {/* Controls & keyboard shortcuts (below layers) */}
      <div className="rounded-md border border-atlas-border/80 bg-atlas-panel p-2.5 space-y-1.5 text-xs">
        <div className="text-xs font-semibold text-atlas-muted">
          Controls &amp; shortcuts
        </div>
        <div className="space-y-1 text-atlas-muted">
          <div className="flex items-center justify-between gap-1.5">
            <span>Rotate 3D</span>
            <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
              ←↑↓→
            </kbd>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span>Move around</span>
            <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
              WASD
            </kbd>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span>Zoom in / out</span>
            <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
              Q / E
            </kbd>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span>Select several</span>
            <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
              Shift+click
            </kbd>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span>Hide · Undo</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
                H
              </kbd>
              <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-xs text-atlas-ink">
                U
              </kbd>
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span>Views · Clear</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1 py-0.5 font-mono text-xs text-atlas-ink">
                1–4
              </kbd>
              <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1 py-0.5 font-mono text-xs text-atlas-ink">
                Esc
              </kbd>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
