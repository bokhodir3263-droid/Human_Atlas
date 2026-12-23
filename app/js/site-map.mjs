import { organList, organs } from './explore-data.mjs';

// The one list of sections and pages. The section bar, the page bar, "All views",
// the launch setting, page titles and pinned pages are all drawn from it.
//
// Every page sits one level below its section, so each is at most two clicks away.
// The reasons and their sources are in research/navigation.md.
export const sections = [
  ['organs', 'Organs', 'heartOrgan', 'One page per organ: look, cut, move, zoom in and practise'],
  ['anatomy', 'Anatomy', 'tree', 'Whole body, organs and dissection'],
  ['scans', 'Scans', 'scan', 'Real CT, MRI and synchrotron data'],
  ['motion', 'Motion', 'motion', 'Recorded movement, flow and signals'],
  ['micro', 'Tissue to atoms', 'microscope', 'Tissue, cells, slides and proteins', 'Micro'],
  ['library', 'Library', 'library', 'Guided paths, index and sources'],
].map(([id, title, glyph, note, short]) => ({ id, title, glyph, note, short }));

// id, section, title, glyph, route, what the page is for
export const pages = [
  ...organList.map((o) => ['explore-' + o.id, 'organs', o.title, o.glyph, 'explore/' + o.id, o.note]),

  ['organ', 'anatomy', 'Whole body', 'tree', 'organ/regional/all', 'Show, hide and separate every part in a tree'],
  ['heart', 'anatomy', 'Organ models', 'organs', 'organ/sio-heart-and-pericardium', 'Open one organ and cut through its recorded tissue'],
  ['specimen', 'anatomy', 'Dissection', 'camera', 'organ/sio-set-heart', 'Compare frozen tissue and CT in 16 regions'],
  ['anatomy', 'anatomy', 'Regions and nerves', 'nerves', 'anatomy', 'Trace nerves, inspect attachments and practise'],
  ['body', 'anatomy', 'Body models', 'body', 'body/bp3d', 'Explore three separate whole-body models'],
  ['lab', 'anatomy', 'Layers', 'layers', 'lab/left-foot', 'Peel feet, hands and other regions layer by layer'],
  ['dissect', 'anatomy', 'Cut a body model', 'dissect', 'body/bp3d/dissect', 'Cut a model or pull its parts apart', { bar: false }],

  ['scan', 'scans', 'Whole organs', 'scan', 'scan', 'Cut open nine scanned organs and one kidney up close'],
  ['torso', 'scans', 'Torso CT', 'torso', 'organ/ct-atlas?sections=1', 'Show any of 109 labelled parts in three linked planes'],
  ['brain', 'scans', 'Brain MRI', 'brain', 'organ/brain-mri?sections=1', 'Explore 193 automated brain labels'],
  ['sections', 'scans', 'Head-to-foot CT', 'sections', 'sections/F/chest', 'Follow one point through three planes'],
  ['radiology', 'scans', 'CT and MRI slices', 'radiology', 'radiology/ct', 'Step through slices with 66 outlined structures'],

  ['beat', 'motion', 'Heartbeat', 'heartOrgan', 'organ/beat?play=1', 'Ten phases of one beating heart from CT'],
  ['breath', 'motion', 'Breathing', 'lung', 'organ/breath?play=1&displacement=1', 'Eleven states of the lungs from 4D MRI'],
  ['shoulder', 'motion', 'Shoulder', 'bone', 'organ/shoulder?play=1', 'Five arm movements tracked inside the body'],
  ['gait', 'motion', 'Walking', 'gait', 'organ/gait?play=1', 'Muscle paths and ground forces while walking'],
  ['flow', 'motion', 'Blood flow', 'flow', 'organ/cmr-flow?play=1', 'Measured blood speed in the heart and aorta'],
  ['voice', 'motion', 'Voice', 'voice', 'organ/voice?play=1', 'Vocal folds filmed at high speed'],
  ['eye', 'motion', 'Eye focus', 'iris', 'organ/eye?play=1&rays=1', 'How the lens bends light at 17 settings'],
  ['physiology', 'motion', 'ECG', 'physiology', 'physiology', 'Replay a 12-lead heart recording'],
  ['motion', 'motion', 'All studies', 'grid', 'organ/gait', 'Every recording and model, in one list'],

  ['tissue', 'micro', 'Tissue units', 'tissue', 'tissue', 'Reviewed drawings of the smallest working units'],
  ['cell', 'micro', 'Cells', 'cell', 'cell', 'Kidney cell markers and open cell libraries'],
  ['microscope', 'micro', 'Microscope', 'microscope', 'microscope/kidney', 'Stained tissue and electron microscopy'],
  ['molecule', 'micro', 'Molecules', 'molecule', 'molecule/4HHB', 'Protein structures measured by experiment'],
  ['atom', 'micro', 'Atoms', 'atom', 'molecule/4HHB/4431', 'Pick single atoms and measure distances'],

  ['learn', 'library', 'Guided paths', 'learn', 'learn/kidney', 'Go from a whole body to one atom, with a quiz'],
  ['compare', 'library', 'Compare', 'compare', 'compare/pancreas/islet', 'Put two independent records side by side'],
  ['reference', 'library', 'Anatomy index', 'reference', 'reference', 'Search tables of parts, nerves and cell markers'],
  ['research', 'library', 'Sources', 'research', 'research', 'Every source, licence, file and checksum'],
  ['downloads', 'library', 'Downloads', 'download', 'downloads', 'Save models, scans and tables, or keep them offline'],
  ['present', 'library', 'Presentation', 'present', 'present', 'Arrange saved views and play them'],
].map(([id, section, title, glyph, route, note, extra]) => ({ id, section, title, glyph, route, note, bar: true, ...extra }));

export const pageById = new Map(pages.map((p) => [p.id, p]));
export const sectionById = new Map(sections.map((s) => [s.id, s]));

const movement = {
  'cine-heart': 'beat', 'scope-heart': 'beat',
  'ct-breath': 'breath', airway: 'breath',
  running: 'gait', squat: 'gait',
  'cmr-flow': 'flow', 'inlet-flow': 'flow',
  pupil: 'eye',
};
// Which page an address belongs to. Deep links light up the page they came from.
export function locate(level, parts = []) {
  const name = (parts[1] || '').split('?')[0];
  if (level === 'explore') return 'explore-' + (Object.hasOwn(organs, name) ? name : 'heart');
  if (level === 'molecule' && parts[2]) return 'atom';
  if (level !== 'organ') return pageById.has(level) ? level : 'organ';
  if (name === 'ct-atlas') return 'torso';
  if (name === 'brain-mri') return 'brain';
  if (name.startsWith('sio-set-')) return 'specimen';
  if (name.startsWith('shoulder')) return 'shoulder';
  if (Object.hasOwn(movement, name)) return movement[name];
  if (['beat', 'breath', 'gait', 'voice', 'eye'].includes(name)) return name;
  if (!name || ['regional', 'z', 'bp3d', 'female', 'male'].includes(name)) return 'organ';
  return 'heart';
}
