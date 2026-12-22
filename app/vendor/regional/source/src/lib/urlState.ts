import { ALL_LAYERS, getMeshInfo, getStructureById, isSameSelection } from './anatomyGraph';
import {
  LIMB_REGIONS,
  REGION_OPTIONS,
  type CameraSnapshot,
  type LayerId,
  type SelectedItem,
  type ViewScope,
} from '../types/anatomy';

const VALID_SCOPES = new Set<string>([
  ...REGION_OPTIONS.map((r) => r.id),
  ...LIMB_REGIONS.flatMap((l) => Object.values(l.scopes)),
]);

export interface ParsedUrlState {
  /** Selected structures in click order; the last one is the active one. */
  selection?: SelectedItem[];
  scope?: ViewScope;
  opacity?: Record<LayerId, number>;
  hidden?: string[];
  label?: boolean;
  visibleLayers?: Record<LayerId, boolean>;
  showAttachments?: boolean;
  isolated?: boolean;
  camera?: CameraSnapshot;
}

export function parseViewFromUrl(search: string): ParsedUrlState {
  const params = new URLSearchParams(search);
  const out: ParsedUrlState = {};

  // `s` or `m` is the active structure; repeated `also` entries are the rest of a group
  const s = params.get('s');
  const m = params.get('m');
  const active: SelectedItem | null =
    s && getStructureById(s)
      ? { kind: 'structure', id: s }
      : m && getMeshInfo(m)
        ? { kind: 'mesh', name: m }
        : null;
  if (active) {
    const selection: SelectedItem[] = [];
    for (const entry of params.getAll('also')) {
      const value = entry.slice(2);
      const item: SelectedItem | null =
        entry.startsWith('s:') && getStructureById(value)
          ? { kind: 'structure', id: value }
          : entry.startsWith('m:') && getMeshInfo(value)
            ? { kind: 'mesh', name: value }
            : null;
      if (item && ![...selection, active].some((x) => isSameSelection(x, item))) selection.push(item);
    }
    out.selection = [...selection, active];
  }

  const scope = params.get('scope');
  if (scope && VALID_SCOPES.has(scope)) {
    out.scope = scope as ViewScope;
  }

  const layersParam = params.get('layers');
  if (layersParam !== null) {
    const enabled = new Set(layersParam.split(',').filter(Boolean));
    const map = {} as Record<LayerId, boolean>;
    for (const l of ALL_LAYERS) {
      map[l] = enabled.has(l);
    }
    // Links made before the cartilage layer existed have no `cart`: cartilage followed bones and ligaments
    const cart = params.get('cart');
    map.cartilage = cart === null ? map.bones || map.ligaments : cart === '1';
    out.visibleLayers = map;
  }

  const values = params.get('opacity')?.split(',').map(Number);
  if (values?.length === ALL_LAYERS.length && values.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)) {
    out.opacity = Object.fromEntries(ALL_LAYERS.map((id, i) => [id, values[i]])) as Record<LayerId, number>;
  }
  out.hidden = params.getAll('hide').filter((name) => !!getMeshInfo(name));
  out.label = params.get('label') !== '0';
  const att = params.get('att');
  if (att === '1') out.showAttachments = true;
  else if (att === '0') out.showAttachments = false;

  const iso = params.get('iso');
  if (iso === '1') out.isolated = true;

  const cam = params.get('cam');
  if (cam) {
    const nums = cam.split(',').map(Number);
    if (
      nums.length === 6 &&
      nums.every((n) => Number.isFinite(n) && Math.abs(n) <= 100) &&
      nums.slice(0, 3).some((v, i) => v !== nums[i + 3])
    ) {
      out.camera = {
        pos: [nums[0], nums[1], nums[2]],
        target: [nums[3], nums[4], nums[5]],
      };
    }
  }

  return out;
}

export function buildShareableUrl(opts: {
  selection: SelectedItem[];
  scope: ViewScope;
  visibleLayers: Record<LayerId, boolean>;
  showAttachments: boolean;
  isolated: boolean;
  camera: CameraSnapshot | null;
  opacity: Record<LayerId, number>;
  hidden: Set<string>;
  label: boolean;
}): string {
  const params = new URLSearchParams();
  const active = opts.selection[opts.selection.length - 1];
  if (active?.kind === 'structure') params.set('s', active.id);
  else if (active?.kind === 'mesh') params.set('m', active.name);
  for (const item of opts.selection.slice(0, -1)) {
    params.append('also', item.kind === 'structure' ? `s:${item.id}` : `m:${item.name}`);
  }

  params.set('scope', opts.scope);
  params.set('opacity', ALL_LAYERS.map((l) => opts.opacity[l]).join(','));
  if (!opts.label) params.set('label', '0');
  opts.hidden.forEach((name) => params.append('hide', name));

  const activeLayers = ALL_LAYERS.filter((l) => l !== 'cartilage' && opts.visibleLayers[l]);
  params.set('layers', activeLayers.join(','));
  params.set('cart', opts.visibleLayers.cartilage ? '1' : '0');

  params.set('att', opts.showAttachments ? '1' : '0');
  if (opts.isolated) params.set('iso', '1');

  if (opts.camera) {
    const fmt = (n: number) => Number(n.toFixed(3));
    const vals = [...opts.camera.pos.map(fmt), ...opts.camera.target.map(fmt)];
    params.set('cam', vals.join(','));
  }

  if (window.parent !== window && new URLSearchParams(location.search).has('embedded')) {
    return window.parent.location.href.split('#')[0] + '#/anatomy/view/' + encodeURIComponent(params.toString());
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?${params.toString()}`;
}
