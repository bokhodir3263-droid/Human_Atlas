import { AtlasLinks, EvidenceLink, route } from './AtlasLinks';
import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Crosshair,
  EyeOff,
  Focus,
  Link2,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import {
  getStructureForMesh,
  formatExtentLabel,
  getForwardRelations,
  getMatchingAttachmentBases,
  getMeshInfo,
  getReverseRelations,
  getStructureById,
  normalizeRecordRegion,
  recordMatchesScope,
  stripSide,
  STRUCTURE_RECORDS,
} from '../lib/anatomyGraph';
import { CURATED_REGIONS, type CuratedRegionId, type DetailField, type SelectedItem } from '../types/anatomy';
import { RichText } from './RichText';
import { SelectionBar } from './SelectionBar';

interface FactsPanelProps {
  selectedStructureId: string | null;
  selectedRawMeshName: string | null;
  selection: SelectedItem[];
  selectSeveral: boolean;
  onToggleSelectSeveral: () => void;
  onActivateSelected: (item: SelectedItem) => void;
  onRemoveSelected: (item: SelectedItem) => void;
  isolated: boolean;
  showAttachments: boolean;
  onSelectStructure: (structureId: string) => void;
  onToggleIsolate: () => void;
  onShowMuscleAttachments: () => void;
  onHideCurrent: () => void;
  onClearSelection: () => void;
  onStartQuiz: () => void;
}

const FIELD_LABELS: Record<DetailField, string> = {
  origin: 'Origin',
  insertion: 'Insertion',
  action: 'Action',
  roots: 'Roots',
  course: 'Course',
  branches: 'Branches',
  skin_supplied: 'Skin supplied',
  injury_deficit: 'Injury & deficit',
  territory: 'Territory',
  anastomoses: 'Anastomoses',
  landmarks: 'Landmarks',
  articulations: 'Articulations',
  surgical_notes: 'In surgery',
  variants: 'Variants',
};

const REGION_LABELS = new Map(CURATED_REGIONS.map((r) => [r.id, r.label]));

export const FactsPanel: React.FC<FactsPanelProps> = ({
  selectedStructureId,
  selectedRawMeshName,
  selection,
  selectSeveral,
  onToggleSelectSeveral,
  onActivateSelected,
  onRemoveSelected,
  isolated,
  showAttachments,
  onSelectStructure,
  onToggleIsolate,
  onShowMuscleAttachments,
  onHideCurrent,
  onClearSelection,
  onStartQuiz,
}) => {
  const [showSources, setShowSources] = useState(false);
  const [directoryRegion, setDirectoryRegion] = useState<'all' | CuratedRegionId>('all');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const filteredDirectoryRecords = useMemo(
    () =>
      directoryRegion === 'all'
        ? STRUCTURE_RECORDS
        : STRUCTURE_RECORDS.filter((r) => recordMatchesScope(r, directoryRegion)),
    [directoryRegion],
  );

  const categories = useMemo(
    () =>
      [
        {
          key: 'muscle',
          label: 'Muscles',
          dotColor: '#B05B5C',
          items: filteredDirectoryRecords.filter((r) => r.type === 'muscle'),
        },
        {
          key: 'nerve',
          label: 'Nerves',
          dotColor: '#C98508',
          items: filteredDirectoryRecords.filter((r) => r.type === 'nerve'),
        },
        {
          key: 'vessel',
          label: 'Arteries & veins',
          dotColor: '#C53644',
          items: filteredDirectoryRecords.filter((r) => r.type === 'artery' || r.type === 'vein'),
        },
        {
          key: 'bone',
          label: 'Bones',
          dotColor: '#C8BA9D',
          items: filteredDirectoryRecords.filter((r) => r.type === 'bone'),
        },
        {
          key: 'organ',
          label: 'Organs',
          dotColor: '#A96D73',
          items: filteredDirectoryRecords.filter((r) => r.type === 'organ'),
        },
        {
          key: 'lymph',
          label: 'Lymph nodes & spleen',
          dotColor: '#5C8D5A',
          items: filteredDirectoryRecords.filter((r) => r.type === 'lymph'),
        },
      ].filter((c) => c.items.length > 0),
    [filteredDirectoryRecords],
  );

  const record = getStructureById(selectedStructureId);

  if (!record && !selectedRawMeshName) {
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-atlas-muted">
            2,695 model parts · 273 study profiles
          </p>
          <h2 className="text-xl font-serif font-semibold text-atlas-ink leading-snug">Explore the body</h2>
          <p className="text-sm text-atlas-muted leading-relaxed">
            Select a part to see its name. Choose a muscle to trace its nerve in gold, or choose a nerve to reveal
            the muscles linked to it.
          </p>
        </div>

        <div className="rounded-lg border border-atlas-border bg-atlas-panelSoft/70 p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-atlas-muted">
            Start with a structure
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['biceps-brachii', 'Biceps brachii'],
              ['scaphoid', 'Scaphoid (hand)'],
              ['sciatic-nerve', 'Sciatic nerve'],
              ['circle-of-willis', 'Circle of Willis'],
              ['facial-nerve', 'Facial nerve (CN VII)'],
              ['spinal-cord-tracts', 'Spinal cord tracts'],
              ['aortic-arch', 'Aortic arch'],
              ['pancreas', 'Pancreas'],
              ['gallbladder', 'Gallbladder'],
              ['pudendal-nerve', 'Pudendal nerve'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectStructure(id)}
                className="rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1 text-xs font-medium text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <AtlasLinks id="start" />
        {/* Whole-body MRCS curated directory */}
        <div className="rounded-lg border border-atlas-border bg-atlas-panel p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between font-medium text-atlas-ink">
            <span>Study profiles</span>
            <span className="font-mono text-atlas-muted">{filteredDirectoryRecords.length} structures</span>
          </div>

          {/* Region selector */}
          <div className="flex items-center gap-2">
            <label htmlFor="facts-region-filter" className="text-atlas-muted shrink-0">
              Region:
            </label>
            <div className="relative flex-1">
              <select
                id="facts-region-filter"
                value={directoryRegion}
                onChange={(e) => setDirectoryRegion(e.target.value as 'all' | CuratedRegionId)}
                style={{ WebkitAppearance: 'none', appearance: 'none' }}
                className="w-full rounded-md border border-atlas-border bg-atlas-panelSoft/60 pl-2.5 pr-7 py-1 text-xs font-medium text-atlas-ink focus:border-atlas-ochre focus:outline-none cursor-pointer"
              >
                <option value="all">All regions ({STRUCTURE_RECORDS.length})</option>
                {CURATED_REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-atlas-muted"
                aria-hidden="true"
              />
            </div>
          </div>

          <ul className="divide-y divide-atlas-border/60 border-t border-atlas-border/60">
            {categories.map((cat) => {
              const isOpen = expandedCategory === cat.key;
              return (
                <li key={cat.key}>
                  <button
                    type="button"
                    onClick={() => setExpandedCategory(isOpen ? null : cat.key)}
                    aria-expanded={isOpen}
                    className="w-full py-1.5 flex items-center justify-between gap-2 text-left hover:text-atlas-ochreLink transition-colors"
                  >
                    <span className="flex items-center gap-2 text-atlas-ink font-medium">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.dotColor }} />
                      <span>{cat.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-atlas-muted">
                      <span>{cat.items.length}</span>
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="pb-2 pl-4 pr-1 max-h-44 overflow-y-auto atlas-scroll flex flex-wrap gap-1">
                      {cat.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectStructure(item.id)}
                          className="rounded border border-atlas-border bg-atlas-panelSoft/70 px-2 py-0.5 text-xs text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink transition-colors"
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="pt-2 border-t border-atlas-border flex items-center justify-between gap-2 text-xs text-atlas-muted">
          <span>Ready to test yourself?</span>
          <button
            type="button"
            onClick={onStartQuiz}
            className="font-medium text-atlas-teal underline underline-offset-2 hover:text-atlas-ink"
          >
            Start quiz
          </button>
        </div>
      </div>
    );
  }

  const groupSize = selection.length;
  const selectionBar = (
    <SelectionBar
      selection={selection}
      selectSeveral={selectSeveral}
      onToggleSelectSeveral={onToggleSelectSeveral}
      onActivate={onActivateSelected}
      onRemove={onRemoveSelected}
    />
  );

  // Fallback for additional Z-Anatomy meshes outside the 261 curated MRCS records
  if (!record && selectedRawMeshName) {
    const info = getMeshInfo(selectedRawMeshName);
    const unknown = selectedRawMeshName.includes('?');
    const displayName = unknown ? 'Unidentified mesh' : stripSide(selectedRawMeshName);
    return (
      <div className="space-y-4">
        {selectionBar}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block text-xs font-medium text-atlas-muted">
              {info?.layer ?? 'Structure'} ·{' '}
              {info?.sideStatus === 'disputed' ? 'Side disputed' : (info?.side ?? 'body')} · 3D mesh
            </span>
            <h2 className="text-xl font-serif font-semibold text-atlas-ink leading-snug mt-0.5">{displayName}</h2>
            <p className="text-xs font-mono text-atlas-muted mt-0.5">{selectedRawMeshName}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleIsolate}
              aria-pressed={isolated}
              className={`p-1.5 rounded border text-xs ${
                isolated
                  ? 'border-atlas-ochre bg-amber-50 text-atlas-ochreLink'
                  : 'border-atlas-border text-atlas-muted hover:text-atlas-ink'
              }`}
              title={
                isolated ? 'Exit isolate' : groupSize > 1 ? `Isolate ${groupSize} structures` : 'Isolate structure'
              }
              aria-label={
                isolated ? 'Exit isolate' : groupSize > 1 ? `Isolate ${groupSize} structures` : 'Isolate structure'
              }
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onHideCurrent}
              className="p-1.5 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink"
              title={groupSize > 1 ? `Hide ${groupSize} structures (H)` : 'Hide structure (H)'}
              aria-label={groupSize > 1 ? `Hide ${groupSize} structures` : 'Hide structure'}
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="p-1.5 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink"
              title="Clear selection"
              aria-label="Clear selection"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-atlas-border bg-atlas-panelSoft/70 p-3.5 text-xs text-atlas-muted leading-relaxed">
          {unknown && (
            <p className="mb-2 font-semibold">
              The source has no usable name for this mesh. Its identity is unresolved.
            </p>
          )}
          {!unknown && (
            <a
              className="profile-link"
              target="_top"
              href={route('reference/all/' + encodeURIComponent(displayName.replace(/ muscle$/, '')))}
            >
              Search HuBMAP tables ↗
            </a>
          )}
          {info?.sideStatus === 'disputed' && (
            <p className="mb-2 font-semibold">
              The source suffix conflicts with the mesh position. Do not use this pair to learn left and right.
            </p>
          )}
          {info?.sideStatus === 'paired' && (
            <p className="mb-2">Side inferred from its named counterpart and checked against its coordinates.</p>
          )}
          Selected as a single part. Hiding or isolating it affects this mesh alone.
          {getStructureForMesh(selectedRawMeshName) && (
            <button
              className="profile-link"
              onClick={() => onSelectStructure(getStructureForMesh(selectedRawMeshName)!.id)}
            >
              Open linked study profile ↗
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onClearSelection}
            className="rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-xs font-medium text-atlas-ochreLink hover:text-atlas-ink"
          >
            Browse study profiles
          </button>
        </div>
      </div>
    );
  }

  // Full curated MRCS structure record
  const rec = record!;
  const innervatedBy = getForwardRelations(rec.id, 'innervated_by');
  const suppliedBy = getForwardRelations(rec.id, 'supplied_by');
  const drainsTo = getForwardRelations(rec.id, 'drains_to');
  const continuationOf = getForwardRelations(rec.id, 'continuation_of');

  const musclesSupplied = rec.type === 'nerve' ? getReverseRelations(rec.id, 'innervated_by') : [];
  const musclesFedByArtery = rec.type === 'artery' ? getReverseRelations(rec.id, 'supplied_by') : [];
  const arteryBranches = rec.type === 'artery' ? getReverseRelations(rec.id, 'continuation_of') : [];
  const tributaries = rec.type === 'vein' || rec.type === 'lymph' ? getReverseRelations(rec.id, 'drains_to') : [];
  const nervesAtRiskOnBone = rec.type === 'bone' ? getReverseRelations(rec.id, 'at_risk_in_fracture_of') : [];
  const bonesAtRiskForNerve = rec.type === 'nerve' ? getForwardRelations(rec.id, 'at_risk_in_fracture_of') : [];

  const matchingAttachments = rec.type === 'muscle' ? getMatchingAttachmentBases(rec.id) : new Set<string>();

  const sameNervePeers =
    rec.type === 'muscle'
      ? innervatedBy.flatMap(({ targetRecord }) =>
          getReverseRelations(targetRecord.id, 'innervated_by')
            .map((e) => e.sourceRecord)
            .filter((peer) => peer.id !== rec.id),
        )
      : [];
  const uniqueSameNervePeers = Array.from(new Map(sameNervePeers.map((p) => [p.id, p])).values());

  const uniqueSources = Array.from(
    new Set([...rec.facts.map((f) => f.source), ...rec.details.map((d) => d.source)]),
  );

  const regionName = REGION_LABELS.get(normalizeRecordRegion(rec.region)) ?? rec.region;

  return (
    <div className="space-y-4">
      {selectionBar}
      {/* Header */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-atlas-muted">
              {rec.type} · {regionName}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleIsolate}
              aria-pressed={isolated}
              className={`p-1.5 rounded border transition-colors ${
                isolated
                  ? 'border-atlas-ochre bg-amber-50 text-atlas-ochreLink'
                  : 'border-atlas-border text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre'
              }`}
              title={
                isolated
                  ? 'Exit isolate view'
                  : `Isolate ${groupSize > 1 ? `${groupSize} structures` : rec.name} and linked structures`
              }
              aria-label={
                isolated ? 'Exit isolate view' : `Isolate ${groupSize > 1 ? `${groupSize} structures` : rec.name}`
              }
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onHideCurrent}
              className="p-1.5 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre"
              title={`Hide ${groupSize > 1 ? `${groupSize} structures` : rec.name} (H)`}
              aria-label={`Hide ${groupSize > 1 ? `${groupSize} structures` : rec.name}`}
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="p-1.5 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre"
              title="Clear selection"
              aria-label="Clear selection"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <h2 className="text-2xl font-serif font-semibold text-atlas-ink leading-tight">{rec.name}</h2>
        {rec.latinName && <div className="text-xs italic text-atlas-muted">{rec.latinName}</div>}

        {rec.type !== 'muscle' && <AtlasLinks id={rec.id} />}
        {/* Primary nerve subtitle for muscles */}
        {innervatedBy.length > 0 && (
          <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {innervatedBy.map(({ targetRecord, fact }) => (
              <span
                key={`${targetRecord.id}-${fact.extent ?? 'full'}`}
                className="inline-flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectStructure(targetRecord.id)}
                  className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/70 underline-offset-2 hover:text-atlas-ink"
                >
                  {targetRecord.name}
                </button>
                {fact.roots && fact.roots.length > 0 && (
                  <span className="font-mono text-atlas-muted">{fact.roots.join(', ')}</span>
                )}
                {innervatedBy.length > 1 && (
                  <span className="rounded bg-atlas-panelSoft border border-atlas-border px-1.5 py-0.5 text-xs text-atlas-muted">
                    {formatExtentLabel(fact.extent)}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        <EvidenceLink id={rec.id} />
        {/* Quick bone attachment reveal for muscles that have exported .ol/.el patches */}
        {rec.type === 'muscle' && matchingAttachments.size > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onShowMuscleAttachments}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                showAttachments
                  ? 'border-atlas-ochre bg-amber-50 text-atlas-ink'
                  : 'border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-atlas-ochre" />
              <span>
                {showAttachments
                  ? `Showing ${matchingAttachments.size} left-side site(s)`
                  : `Show sites on left arm (${matchingAttachments.size})`}
              </span>
            </button>
          </div>
        )}
      </div>

      {rec.type === 'muscle' && <AtlasLinks id={rec.id} />}
      {/* Derived bidirectional muscles supplied callout for nerves */}
      {rec.type === 'nerve' && musclesSupplied.length > 0 && (
        <div className="rounded-lg border border-atlas-ochre/35 bg-atlas-panelSoft/80 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-atlas-ink">
            <Focus className="w-3.5 h-3.5 text-atlas-ochre" />
            Muscles supplied ({musclesSupplied.length}, highlighted on body)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {musclesSupplied.map(({ sourceRecord, fact }) => (
              <button
                key={sourceRecord.id}
                type="button"
                onClick={() => onSelectStructure(sourceRecord.id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-atlas-border bg-atlas-panel px-2 py-1 text-xs font-medium text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink transition-colors"
              >
                <span>{sourceRecord.name}</span>
                {fact.extent && fact.extent !== 'full' && (
                  <span className="text-atlas-muted font-normal">({fact.extent})</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Structured clinical table */}
      <dl className="divide-y divide-atlas-border border-t border-b border-atlas-border text-xs">
        {continuationOf.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Origin</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed space-y-1">
              {continuationOf.map(({ targetRecord, fact }) => (
                <div key={targetRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(targetRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {targetRecord.name}
                  </button>
                  {fact.note ? <span className="text-atlas-muted"> — {fact.note}</span> : null}
                </div>
              ))}
            </dd>
          </div>
        )}

        {arteryBranches.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Continuations</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed flex flex-wrap gap-x-2 gap-y-1">
              {arteryBranches.map(({ sourceRecord }, idx) => (
                <React.Fragment key={sourceRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(sourceRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {sourceRecord.name}
                  </button>
                  {idx < arteryBranches.length - 1 ? <span className="text-atlas-muted">·</span> : null}
                </React.Fragment>
              ))}
            </dd>
          </div>
        )}

        {drainsTo.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">
              {rec.type === 'lymph' ? 'Next nodes' : 'Drains into'}
            </dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed space-y-1">
              {drainsTo.map(({ targetRecord, fact }) => (
                <div key={targetRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(targetRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {targetRecord.name}
                  </button>
                  {fact.note ? <span className="text-atlas-muted"> — {fact.note}</span> : null}
                </div>
              ))}
            </dd>
          </div>
        )}

        {tributaries.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">
              {rec.type === 'lymph' ? 'Receives from' : 'Tributaries'}
            </dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed flex flex-wrap gap-x-2 gap-y-1">
              {tributaries.map(({ sourceRecord }, idx) => (
                <React.Fragment key={sourceRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(sourceRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {sourceRecord.name}
                  </button>
                  {idx < tributaries.length - 1 ? <span className="text-atlas-muted">·</span> : null}
                </React.Fragment>
              ))}
            </dd>
          </div>
        )}

        {suppliedBy.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Blood supply</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed space-y-1">
              {suppliedBy.map(({ targetRecord, fact }) => (
                <div key={targetRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(targetRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {targetRecord.name}
                  </button>
                  {fact.note ? <span className="text-atlas-muted"> — {fact.note}</span> : null}
                </div>
              ))}
            </dd>
          </div>
        )}

        {uniqueSameNervePeers.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Same nerve</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed flex flex-wrap gap-x-2 gap-y-1">
              {uniqueSameNervePeers.map((peer, idx) => (
                <React.Fragment key={peer.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(peer.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {peer.name}
                  </button>
                  {idx < uniqueSameNervePeers.length - 1 ? <span className="text-atlas-muted">·</span> : null}
                </React.Fragment>
              ))}
            </dd>
          </div>
        )}

        {musclesFedByArtery.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Supplies</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed flex flex-wrap gap-x-2 gap-y-1">
              {musclesFedByArtery.map(({ sourceRecord }, idx) => (
                <React.Fragment key={sourceRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(sourceRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {sourceRecord.name}
                  </button>
                  {idx < musclesFedByArtery.length - 1 ? <span className="text-atlas-muted">·</span> : null}
                </React.Fragment>
              ))}
            </dd>
          </div>
        )}

        {nervesAtRiskOnBone.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Nerves at risk</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed space-y-1">
              {nervesAtRiskOnBone.map(({ sourceRecord, fact }) => (
                <div key={sourceRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(sourceRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {sourceRecord.name}
                  </button>
                  {fact.note ? <span className="text-atlas-muted"> — {fact.note}</span> : null}
                </div>
              ))}
            </dd>
          </div>
        )}

        {bonesAtRiskForNerve.length > 0 && (
          <div className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">Fracture risk</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed space-y-1">
              {bonesAtRiskForNerve.map(({ targetRecord, fact }) => (
                <div key={targetRecord.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStructure(targetRecord.id)}
                    className="font-medium text-atlas-ochreLink underline decoration-atlas-ochre/60 underline-offset-2 hover:text-atlas-ink"
                  >
                    {targetRecord.name}
                  </button>
                  {fact.note ? <span className="text-atlas-muted"> — {fact.note}</span> : null}
                </div>
              ))}
            </dd>
          </div>
        )}

        {rec.details.map((detail) => (
          <div key={detail.field} className="grid grid-cols-12 gap-2 py-2.5">
            <dt className="col-span-4 font-medium text-atlas-muted">{FIELD_LABELS[detail.field]}</dt>
            <dd className="col-span-8 text-atlas-ink leading-relaxed">
              <RichText text={detail.text} onSelectStructure={onSelectStructure} />
            </dd>
          </div>
        ))}
      </dl>

      {/* Meshes grouped into this record */}
      <div className="text-xs text-atlas-muted flex items-center gap-1.5 flex-wrap">
        <Link2 className="w-3.5 h-3.5 shrink-0" />
        <span>Model parts:</span>
        {rec.meshes.map((m) => (
          <span key={m} className="rounded bg-atlas-panelSoft px-1.5 py-0.5 font-mono text-atlas-ink">
            {m}
          </span>
        ))}
      </div>

      {/* Sources */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center text-xs">
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium text-atlas-muted hover:text-atlas-ink"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {showSources ? 'Hide sources' : `Sources (${uniqueSources.length})`}
          </button>
        </div>

        {showSources && (
          <ul className="rounded-lg border border-atlas-border bg-atlas-panelSoft/70 p-2.5 space-y-1 text-xs text-atlas-muted list-disc pl-5">
            {uniqueSources.map((src) => (
              <li key={src}>{src}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
