import bonesRaw from '../data/structures/upper-limb-bones.json';
import musclesRaw from '../data/structures/upper-limb-muscles.json';
import nervesRaw from '../data/structures/upper-limb-nerves.json';
import vesselsLymphRaw from '../data/structures/upper-limb-vessels-lymph.json';
import lowerLimbRaw from '../data/structures/lower-limb-structures.json';
import headNeckRaw from '../data/structures/head-neck-structures.json';
import thoraxRaw from '../data/structures/thorax-structures.json';
import abdomenPelvisRaw from '../data/structures/abdomen-pelvis-structures.json';
import brainSpineRaw from '../data/structures/brain-spine-structures.json';
import rawManifest from '../data/generated/body-manifest.json';
import { getLimbView, keepSide } from './limbViews';
import type {
  AnatomyStructureRecord,
  BodyManifest,
  CuratedRegionId,
  ExportedStructureEntry,
  InnervationExtent,
  LayerId,
  RelationFact,
  RelationKind,
  SelectedItem,
  ViewScope,
} from '../types/anatomy';

export const MANIFEST = rawManifest as unknown as BodyManifest;

export const ALL_LAYERS: LayerId[] = [
  'bones',
  'ligaments',
  'cartilage',
  'muscles',
  'arteries',
  'veins',
  'nerves',
  'lymphatics',
  'organs',
];

/**
 * Cartilage has no model file of its own: the source model files it under bones, ligaments and
 * organs. These names pull it into one layer, including the fibrocartilage discs, menisci and labra.
 */
export const CARTILAGE_HOST_LAYERS: LayerId[] = ['bones', 'ligaments', 'organs'];
const CARTILAGE_NAME =
  /\bcartilage\b|\blabrum$|^(Lateral|Medial) meniscus$|^(Articular|Intervertebral|Interpubic) disc\b|^Nucleus pulposus\b|^Epiglottis$/;

export function resolveLayer(baseName: string, fileLayer: LayerId): LayerId {
  return CARTILAGE_HOST_LAYERS.includes(fileLayer) && CARTILAGE_NAME.test(baseName) ? 'cartilage' : fileLayer;
}

export const STRUCTURE_RECORDS: AnatomyStructureRecord[] = [
  ...(bonesRaw as AnatomyStructureRecord[]),
  ...(musclesRaw as AnatomyStructureRecord[]),
  ...(nervesRaw as AnatomyStructureRecord[]),
  ...(vesselsLymphRaw as AnatomyStructureRecord[]),
  ...(lowerLimbRaw as AnatomyStructureRecord[]),
  ...(headNeckRaw as AnatomyStructureRecord[]),
  ...(thoraxRaw as AnatomyStructureRecord[]),
  ...(abdomenPelvisRaw as AnatomyStructureRecord[]),
  ...(brainSpineRaw as AnatomyStructureRecord[]),
];

export function normalizeRecordRegion(region: string): CuratedRegionId {
  if (region === 'lower-limbs' || region === 'lower-limb') return 'lower-limbs';
  if (region === 'left-hand') return 'left-hand';
  if (region === 'left-foot') return 'left-foot';
  if (region === 'head-neck') return 'head-neck';
  if (region === 'brain') return 'brain';
  if (region === 'thorax') return 'thorax';
  if (region === 'abdomen-pelvis') return 'abdomen-pelvis';
  if (region === 'pelvis-perineum') return 'pelvis-perineum';
  if (region === 'back-spine') return 'back-spine';
  return 'upper-limb';
}

export function recordMatchesScope(rec: AnatomyStructureRecord, scope: ViewScope): boolean {
  if (scope === 'whole-body') return true;
  if (normalizeRecordRegion(rec.region) === scope) return true;
  return rec.meshes.some(
    (base) => isMeshInScope(base, scope) || isMeshInScope(`${base}.l`, scope) || isMeshInScope(`${base}.r`, scope),
  );
}

export function getRecordsByRegion(region: CuratedRegionId): AnatomyStructureRecord[] {
  return STRUCTURE_RECORDS.filter((r) => recordMatchesScope(r, region));
}

const recordById = new Map<string, AnatomyStructureRecord>();
const recordByMeshBaseName = new Map<string, AnatomyStructureRecord>();
const meshInfoByOriginalName = new Map<string, ExportedStructureEntry>();
const regionsByOriginalName = new Map<string, Set<ViewScope>>();
const regionLayerCounts = new Map<ViewScope, Record<LayerId, number>>();

for (const rec of STRUCTURE_RECORDS) {
  recordById.set(rec.id, rec);
  for (const m of rec.meshes) {
    recordByMeshBaseName.set(m, rec);
  }
}

function emptyLayerCountMap(): Record<LayerId, number> {
  return {
    bones: 0,
    ligaments: 0,
    cartilage: 0,
    muscles: 0,
    arteries: 0,
    veins: 0,
    nerves: 0,
    lymphatics: 0,
    organs: 0,
  };
}

const originalNamesByBase = new Map<string, string[]>();

// The export tags hands and feet on the left only, so their right-hand twins are matched by base name
const exportedNames = new Set(MANIFEST.structures.map((m) => m.originalName));
const basesInRegion = (region: ViewScope) =>
  new Set(MANIFEST.structures.filter((m) => m.regions?.includes(region)).map((m) => m.baseName));
const handBases = basesInRegion('left-hand');
const footBases = basesInRegion('left-foot');

/** A few right-sided parts were exported without a suffix: their `.l` twin gives them away. */
function getMeshSide(mesh: ExportedStructureEntry): ExportedStructureEntry['side'] {
  if (mesh.side !== 'midline') return mesh.side;
  if (exportedNames.has(`${mesh.baseName}.l`)) return 'right';
  if (exportedNames.has(`${mesh.baseName}.r`)) return 'left';
  return 'midline';
}

function addSideRegions(mesh: ExportedStructureEntry, regs: Set<ViewScope>): void {
  const side = getMeshSide(mesh);
  if (side === 'right' && handBases.has(mesh.baseName)) regs.add('right-hand');
  if (side === 'right' && footBases.has(mesh.baseName)) regs.add('right-foot');
  if (regs.has('lower-limbs')) {
    // Midline parts such as the sacrum belong to either leg
    if (side !== 'right') regs.add('left-lower-limb');
    if (side !== 'left') regs.add('right-lower-limb');
  }
  if (regs.has('upper-limb') || regs.has('right-upper-limb')) regs.add('both-upper-limbs');
  if (regs.has('left-hand') || regs.has('right-hand')) regs.add('both-hands');
  if (regs.has('left-foot') || regs.has('right-foot')) regs.add('both-feet');
}

for (const mesh of MANIFEST.structures) {
  mesh.layer = resolveLayer(mesh.baseName, mesh.layer);
  meshInfoByOriginalName.set(mesh.originalName, mesh);
  const sameBase = originalNamesByBase.get(mesh.baseName);
  if (sameBase) sameBase.push(mesh.originalName);
  else originalNamesByBase.set(mesh.baseName, [mesh.originalName]);
  const regs = new Set<ViewScope>(mesh.regions ?? (mesh.tier === 'upper-limb-left' ? ['upper-limb'] : []));
  addSideRegions(mesh, regs);
  regionsByOriginalName.set(mesh.originalName, regs);

  // Tally whole-body + per-region layer counts
  const wb = regionLayerCounts.get('whole-body') ?? emptyLayerCountMap();
  wb[mesh.layer] = (wb[mesh.layer] ?? 0) + 1;
  regionLayerCounts.set('whole-body', wb);

  for (const r of regs) {
    const m = regionLayerCounts.get(r) ?? emptyLayerCountMap();
    m[mesh.layer] = (m[mesh.layer] ?? 0) + 1;
    regionLayerCounts.set(r, m);
  }
}

export function isMeshInScope(originalName: string, scope: ViewScope): boolean {
  if (scope === 'whole-body') return true;
  const regs = regionsByOriginalName.get(originalName);
  return regs ? regs.has(scope) : false;
}

/** Where to show a record: stay put if the current view already contains it. */
export function getScopeForRecord(rec: AnatomyStructureRecord, current: ViewScope): ViewScope {
  if (current === 'whole-body') return current;
  if (
    getLimbView(current) &&
    rec.meshes.some((base) => getMeshesForBase(base).some((name) => isMeshInScope(name, current)))
  ) {
    return current;
  }
  return keepSide(normalizeRecordRegion(rec.region), current);
}

export function getLayerCountsForScope(scope: ViewScope): Record<LayerId, number> {
  return regionLayerCounts.get(scope) ?? emptyLayerCountMap();
}

export function stripSide(name: string): string {
  if (name.endsWith('.l') || name.endsWith('.r')) return name.slice(0, -2);
  return name;
}

/** Every mesh sharing a base name: left, right and midline. */
export function getMeshesForBase(baseName: string): string[] {
  return originalNamesByBase.get(baseName) ?? [];
}

export function getStructureById(id: string | null | undefined): AnatomyStructureRecord | null {
  if (!id) return null;
  return recordById.get(id) ?? null;
}

export function getStructureForMesh(originalName: string, baseName?: string): AnatomyStructureRecord | null {
  const b = baseName ?? stripSide(originalName);
  return recordByMeshBaseName.get(b) ?? recordByMeshBaseName.get(originalName) ?? null;
}

export function isSameSelection(a: SelectedItem, b: SelectedItem): boolean {
  if (a.kind === 'structure') return b.kind === 'structure' && a.id === b.id;
  return b.kind === 'mesh' && a.name === b.name;
}

export function getSelectionLabel(item: SelectedItem): string {
  return item.kind === 'structure' ? (getStructureById(item.id)?.name ?? item.id) : item.name;
}

/** Profiles can cover multiple sides. Named mesh selections have exact identity. */
export function getSelectionMeshes(item: SelectedItem): string[] {
  return item.kind === 'mesh' ? [item.name] : (getStructureById(item.id)?.meshes ?? []).flatMap(getMeshesForBase);
}

export function getMeshInfo(originalName: string): ExportedStructureEntry | null {
  return meshInfoByOriginalName.get(originalName) ?? null;
}

export interface ReverseRelationEntry {
  sourceRecord: AnatomyStructureRecord;
  fact: RelationFact;
}

export function getReverseRelations(targetId: string, relation: RelationKind): ReverseRelationEntry[] {
  const results: ReverseRelationEntry[] = [];
  for (const rec of STRUCTURE_RECORDS) {
    for (const fact of rec.facts) {
      if (fact.relation === relation && fact.target === targetId) {
        results.push({ sourceRecord: rec, fact });
      }
    }
  }
  return results;
}

export function getForwardRelations(
  id: string,
  relation: RelationKind,
): Array<{ targetRecord: AnatomyStructureRecord; fact: RelationFact }> {
  const rec = getStructureById(id);
  if (!rec) return [];
  const results: Array<{ targetRecord: AnatomyStructureRecord; fact: RelationFact }> = [];
  for (const fact of rec.facts) {
    if (fact.relation === relation) {
      const targetRecord = getStructureById(fact.target);
      if (targetRecord) results.push({ targetRecord, fact });
    }
  }
  return results;
}

export interface HighlightResolution {
  primaryMeshBases: Set<string>;
  exactNames?: Set<string>;
  relatedMeshBases: Set<string>;
  xrayNerveMeshBases: Set<string>;
  hasFocus: boolean;
}

export function resolveHighlights(
  selectedStructureId: string | null,
  selectedRawMeshName: string | null,
): HighlightResolution {
  const primaryMeshBases = new Set<string>();
  const relatedMeshBases = new Set<string>();
  const xrayNerveMeshBases = new Set<string>();

  if (selectedStructureId) {
    const rec = getStructureById(selectedStructureId);
    if (rec) {
      for (const m of rec.meshes) {
        primaryMeshBases.add(m);
        if (rec.type === 'nerve') xrayNerveMeshBases.add(m);
      }

      if (rec.type === 'muscle') {
        for (const { targetRecord } of getForwardRelations(rec.id, 'innervated_by')) {
          for (const m of targetRecord.meshes) {
            relatedMeshBases.add(m);
            if (targetRecord.type === 'nerve') xrayNerveMeshBases.add(m);
          }
        }
      } else if (rec.type === 'nerve') {
        for (const { sourceRecord } of getReverseRelations(rec.id, 'innervated_by')) {
          for (const m of sourceRecord.meshes) relatedMeshBases.add(m);
        }
      } else if (rec.type === 'bone') {
        for (const { sourceRecord } of getReverseRelations(rec.id, 'at_risk_in_fracture_of')) {
          for (const m of sourceRecord.meshes) {
            relatedMeshBases.add(m);
            if (sourceRecord.type === 'nerve') xrayNerveMeshBases.add(m);
          }
        }
      } else if (rec.type === 'artery') {
        for (const { sourceRecord } of getReverseRelations(rec.id, 'supplied_by')) {
          for (const m of sourceRecord.meshes) relatedMeshBases.add(m);
        }
        for (const { sourceRecord } of getReverseRelations(rec.id, 'continuation_of')) {
          for (const m of sourceRecord.meshes) relatedMeshBases.add(m);
        }
      } else if (rec.type === 'vein' || rec.type === 'lymph') {
        for (const { targetRecord } of getForwardRelations(rec.id, 'drains_to')) {
          for (const m of targetRecord.meshes) relatedMeshBases.add(m);
        }
        for (const { sourceRecord } of getReverseRelations(rec.id, 'drains_to')) {
          for (const m of sourceRecord.meshes) relatedMeshBases.add(m);
        }
      } else if (rec.type === 'organ') {
        for (const { targetRecord } of getForwardRelations(rec.id, 'supplied_by')) {
          for (const m of targetRecord.meshes) relatedMeshBases.add(m);
        }
      }
    }
  } else if (selectedRawMeshName) {
    const base = stripSide(selectedRawMeshName);
    primaryMeshBases.add(base);
    const info = getMeshInfo(selectedRawMeshName);
    if (info?.layer === 'nerves') {
      xrayNerveMeshBases.add(base);
    }
  }

  return {
    primaryMeshBases,
    relatedMeshBases,
    xrayNerveMeshBases,
    hasFocus: primaryMeshBases.size > 0,
  };
}

export function resolveSelectionHighlights(selection: SelectedItem[]): HighlightResolution {
  const parts = selection.map((item) =>
    item.kind === 'structure' ? resolveHighlights(item.id, null) : resolveHighlights(null, item.name),
  );
  const union = (pick: (h: HighlightResolution) => Set<string>) => new Set(parts.flatMap((h) => [...pick(h)]));
  const primaryMeshBases = new Set(
    parts.flatMap((p, i) => (selection[i].kind === 'structure' ? [...p.primaryMeshBases] : [])),
  );
  const exactNames = new Set(selection.flatMap((s) => (s.kind === 'mesh' ? [s.name] : [])));
  return {
    primaryMeshBases,
    exactNames,
    relatedMeshBases: union((h) => h.relatedMeshBases),
    xrayNerveMeshBases: union((h) => h.xrayNerveMeshBases),
    hasFocus: primaryMeshBases.size + exactNames.size > 0,
  };
}

/**
 * Matches exported `.ol` / `.el` bone attachment patch `muscleBase` names to the selected muscle record.
 */
export function getMatchingAttachmentBases(selectedStructureId: string | null): Set<string> {
  const out = new Set<string>();
  if (!selectedStructureId) return out;
  const rec = getStructureById(selectedStructureId);
  if (!rec || rec.type !== 'muscle') return out;

  const needles = [
    rec.name.toLowerCase(),
    `${rec.name.toLowerCase()} muscle`,
    ...rec.meshes.map((m) => m.toLowerCase()),
  ];

  for (const att of MANIFEST.attachments.items) {
    const mb = att.muscleBase.toLowerCase();
    if (needles.some((n) => mb === n || mb.includes(n) || n.includes(mb))) {
      out.add(att.originalName);
    }
  }
  return out;
}

export function formatExtentLabel(extent?: InnervationExtent): string {
  if (extent === 'main') return 'main supply';
  if (extent === 'partial') return 'partial';
  return 'full supply';
}

export function getReviewStats() {
  let totalFacts = 0;
  let reviewedFacts = 0;
  const byType: Record<string, number> = {};
  for (const rec of STRUCTURE_RECORDS) {
    byType[rec.type] = (byType[rec.type] ?? 0) + 1;
    for (const f of rec.facts) {
      totalFacts++;
      if (f.status === 'reviewed') reviewedFacts++;
    }
    for (const d of rec.details) {
      totalFacts++;
      if (d.status === 'reviewed') reviewedFacts++;
    }
  }
  return {
    totalRecords: STRUCTURE_RECORDS.length,
    totalFacts,
    reviewedFacts,
    draftFacts: totalFacts - reviewedFacts,
    byType,
  };
}

export function searchStructures(query: string): Array<{
  kind: 'record' | 'mesh';
  id: string;
  label: string;
  sublabel: string;
  layer?: LayerId;
}> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: Array<{
    kind: 'record' | 'mesh';
    id: string;
    label: string;
    sublabel: string;
    layer?: LayerId;
  }> = [];

  for (const rec of STRUCTURE_RECORDS) {
    const haystack = [rec.name, rec.latinName ?? '', ...(rec.synonyms ?? []), ...rec.meshes]
      .join(' ')
      .toLowerCase();
    if (haystack.includes(q)) {
      results.push({
        kind: 'record',
        id: rec.id,
        label: rec.name,
        sublabel: `${rec.type} · ${rec.latinName ?? normalizeRecordRegion(rec.region)}`,
      });
    }
  }

  const seenMeshBases = new Set<string>();
  for (const mesh of MANIFEST.structures) {
    if (recordByMeshBaseName.has(mesh.baseName)) continue;
    if (seenMeshBases.has(mesh.originalName)) continue;
    if (mesh.baseName.toLowerCase().includes(q) || mesh.originalName.toLowerCase().includes(q)) {
      seenMeshBases.add(mesh.originalName);
      results.push({
        kind: 'mesh',
        id: mesh.originalName,
        label: mesh.baseName,
        sublabel: `${mesh.layer} · ${mesh.sideStatus === 'disputed' ? 'side disputed' : mesh.side} · whole body`,
        layer: mesh.layer,
      });
    }
    if (results.length >= 18) break;
  }

  return results.slice(0, 18);
}
