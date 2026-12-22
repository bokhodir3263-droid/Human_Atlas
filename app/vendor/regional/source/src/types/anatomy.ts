export type LayerId =
  | 'bones'
  | 'ligaments'
  | 'cartilage'
  | 'muscles'
  | 'arteries'
  | 'veins'
  | 'nerves'
  | 'lymphatics'
  | 'organs';

/** One selected structure: a curated record, or a model part without a facts page. */
export type SelectedItem =
  | { kind: 'structure'; id: string }
  | { kind: 'mesh'; name: string };

export type ViewScope =
  | 'whole-body'
  | 'upper-limb' // left; the id predates the side switch and is used in old share links
  | 'both-upper-limbs'
  | 'right-upper-limb'
  | 'left-hand'
  | 'both-hands'
  | 'right-hand'
  | 'head-neck'
  | 'brain'
  | 'thorax'
  | 'abdomen-pelvis'
  | 'pelvis-perineum'
  | 'back-spine'
  | 'left-lower-limb'
  | 'lower-limbs' // both
  | 'right-lower-limb'
  | 'left-foot'
  | 'both-feet'
  | 'right-foot';

export type LimbSide = 'left' | 'both' | 'right';

export interface LimbRegion {
  label: string;
  defaultSide: LimbSide;
  scopes: Record<LimbSide, ViewScope>;
}

/** Regions that can be viewed on the left, the right or both sides. */
export const LIMB_REGIONS: LimbRegion[] = [
  {
    label: 'Upper limb',
    defaultSide: 'left',
    scopes: { left: 'upper-limb', both: 'both-upper-limbs', right: 'right-upper-limb' },
  },
  {
    label: 'Hand',
    defaultSide: 'left',
    scopes: { left: 'left-hand', both: 'both-hands', right: 'right-hand' },
  },
  {
    label: 'Lower limb',
    defaultSide: 'both',
    scopes: { left: 'left-lower-limb', both: 'lower-limbs', right: 'right-lower-limb' },
  },
  {
    label: 'Foot',
    defaultSide: 'left',
    scopes: { left: 'left-foot', both: 'both-feet', right: 'right-foot' },
  },
];

export const LIMB_SIDES: LimbSide[] = ['left', 'both', 'right'];

/** Region menu entries. Limb entries use their default side as the id. */
export const REGION_OPTIONS: Array<{ id: ViewScope; label: string }> = [
  { id: 'whole-body', label: 'Whole body' },
  { id: 'upper-limb', label: 'Upper limb' },
  { id: 'left-hand', label: 'Hand' },
  { id: 'head-neck', label: 'Head & neck' },
  { id: 'brain', label: 'Brain & cranial cavity' },
  { id: 'thorax', label: 'Thorax' },
  { id: 'abdomen-pelvis', label: 'Abdomen & pelvis' },
  { id: 'pelvis-perineum', label: 'Pelvis & perineum' },
  { id: 'back-spine', label: 'Back & spine' },
  { id: 'lower-limbs', label: 'Lower limb' },
  { id: 'left-foot', label: 'Foot' },
];

export type CuratedRegionId =
  | 'upper-limb'
  | 'left-hand'
  | 'lower-limbs'
  | 'left-foot'
  | 'head-neck'
  | 'brain'
  | 'thorax'
  | 'abdomen-pelvis'
  | 'pelvis-perineum'
  | 'back-spine';

export const CURATED_REGIONS: Array<{ id: CuratedRegionId; label: string; shortLabel: string }> = [
  { id: 'upper-limb', label: 'Upper limb', shortLabel: 'Upper limb' },
  { id: 'left-hand', label: 'Hand', shortLabel: 'Hand' },
  { id: 'lower-limbs', label: 'Lower limb', shortLabel: 'Lower limb' },
  { id: 'left-foot', label: 'Foot', shortLabel: 'Foot' },
  { id: 'head-neck', label: 'Head & neck', shortLabel: 'Head & neck' },
  { id: 'brain', label: 'Brain & cranial cavity', shortLabel: 'Brain' },
  { id: 'thorax', label: 'Thorax', shortLabel: 'Thorax' },
  { id: 'abdomen-pelvis', label: 'Abdomen & pelvis', shortLabel: 'Abdomen & pelvis' },
  { id: 'pelvis-perineum', label: 'Pelvis & perineum', shortLabel: 'Pelvis & perineum' },
  { id: 'back-spine', label: 'Back & spine', shortLabel: 'Back & spine' },
];

export type StructureType = 'muscle' | 'nerve' | 'artery' | 'vein' | 'bone' | 'lymph' | 'organ';

export type ReviewStatus = 'draft' | 'reviewed';

export type InnervationExtent = 'full' | 'main' | 'partial';

export type RelationKind =
  | 'innervated_by'
  | 'supplied_by'
  | 'origin_on'
  | 'insertion_on'
  | 'drains_to'
  | 'continuation_of'
  | 'at_risk_in_fracture_of';

export interface RelationFact {
  relation: RelationKind;
  target: string;
  roots?: string[];
  extent?: InnervationExtent;
  note?: string;
  source: string;
  status: ReviewStatus;
  reviewed_by: string | null;
}

export type DetailField =
  | 'origin'
  | 'insertion'
  | 'action'
  | 'roots'
  | 'course'
  | 'branches'
  | 'skin_supplied'
  | 'injury_deficit'
  | 'territory'
  | 'anastomoses'
  | 'landmarks'
  | 'articulations'
  | 'surgical_notes'
  | 'variants';

export interface DetailFact {
  field: DetailField;
  text: string;
  source: string;
  status: ReviewStatus;
  reviewed_by: string | null;
}

export interface AnatomyStructureRecord {
  id: string;
  type: StructureType;
  name: string;
  latinName?: string;
  synonyms?: string[];
  region: string;
  meshes: string[];
  facts: RelationFact[];
  details: DetailFact[];
}

export interface ExportedStructureEntry {
  sideStatus?: 'paired' | 'disputed';
  originalName: string;
  baseName: string;
  side: 'left' | 'right' | 'midline';
  layer: LayerId;
  tier: 'upper-limb-left' | 'body-rest';
  regions?: ViewScope[];
}

export interface LayerManifestEntry {
  file: string;
  count: number;
  triangles: number;
  bytes: number;
}

export interface TierManifest {
  layers: Partial<Record<LayerId, LayerManifestEntry>>;
  totals: {
    count: number;
    triangles: number;
    bytes: number;
  };
}

export interface AttachmentManifestItem {
  originalName: string;
  muscleBase: string;
  kind: 'origin' | 'insertion';
  boneParent: string;
}

export interface BodyManifest {
  source: {
    name: string;
    file: string;
    commit: string;
    sha256: string;
    licence: string;
    blenderVersion: string;
  };
  excludedNonCommercial: string[];
  misparentedAttachments: Array<{
    name: string;
    parent: string | null;
    xRange: [number, number];
  }>;
  tiers: {
    'upper-limb-left': TierManifest;
    'body-rest': TierManifest;
  };
  attachments: {
    file: string;
    count: number;
    triangles: number;
    bytes: number;
    items: AttachmentManifestItem[];
  };
  structures: ExportedStructureEntry[];
  totals: {
    structures: number;
    attachments: number;
    triangles: number;
    bytes: number;
  };
}

export type QuizMode = 'find_it' | 'name_it' | 'link_it' | 'clinical';
export type QuizModeFilter = 'all' | QuizMode;
export type QuizRegionFilter = 'all' | CuratedRegionId;
export type QuizCategoryFilter = 'all' | 'muscle' | 'nerve' | 'vessel' | 'bone' | 'lymph' | 'organ';

export interface QuizChoice {
  id: string;
  label: string;
  sublabel?: string;
  correct: boolean;
}

export interface QuizQuestion {
  id: string;
  region: CuratedRegionId;
  /** Optional parent or sub-region scopes that should also match this question in the Region filter */
  subregions?: CuratedRegionId[];
  kind: QuizMode;
  category: Exclude<QuizCategoryFilter, 'all'>;
  prompt: string;
  clinicalContext?: string;
  /** Structure IDs highlighted on the ghosted 3D model BEFORE answering (used by Name it & Link it) */
  markedIds?: string[];
  /** Accepted target structure IDs (for Find it body clicks & Name it text matching) */
  targetIds: string[];
  /** Multiple-choice options (for Link it & Clinical) */
  choices?: QuizChoice[];
  /** Structure IDs illuminated in teal/gold AFTER answering */
  highlightIds: string[];
  explanation: string;
  source: string;
  status: ReviewStatus;
}

export interface CameraSnapshot {
  pos: [number, number, number];
  target: [number, number, number];
}
