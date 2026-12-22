import { LIMB_REGIONS, LIMB_SIDES, type LimbRegion, type LimbSide, type ViewScope } from '../types/anatomy';

const limbByScope = new Map<ViewScope, { limb: LimbRegion; side: LimbSide }>();
for (const limb of LIMB_REGIONS) {
  for (const side of LIMB_SIDES) limbByScope.set(limb.scopes[side], { limb, side });
}

export function getLimbView(scope: ViewScope) {
  return limbByScope.get(scope) ?? null;
}

export function isSameLimb(a: ViewScope, b: ViewScope): boolean {
  const limb = limbByScope.get(a)?.limb;
  return limb !== undefined && limb === limbByScope.get(b)?.limb;
}

/**
 * The view to open for `target`, carrying over a side the user picked.
 * A limb still on its default side opens the target on the target's own default.
 */
export function keepSide(target: ViewScope, current: ViewScope): ViewScope {
  const from = limbByScope.get(current);
  const to = limbByScope.get(target);
  if (!from || !to) return target;
  if (from.limb === to.limb) return current;
  return from.side === from.limb.defaultSide ? target : to.limb.scopes[from.side];
}
