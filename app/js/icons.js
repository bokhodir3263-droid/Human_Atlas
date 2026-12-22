import { paths, medical } from '../vendor/icons/icons.js';
import { el } from './ui.js';

export function glyph(key) {
  const style = medical.has(key)
    ? 'viewBox="0 0 48 48"'
    : 'viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  return (
    '<svg width="18" height="18" fill="none" aria-hidden="true" ' +
    style +
    '>' +
    (paths[key] || paths.inspect) +
    '</svg>'
  );
}
export const icon = (key) => el('span', { class: 'glyph', 'aria-hidden': 'true', html: glyph(key) });
