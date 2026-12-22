// Human Atlas, 2026-12-19. GPL-3.0-or-later.
import { getForwardRelations, getStructureById } from '../lib/anatomyGraph';
const host =
  window.parent !== window && new URLSearchParams(location.search).has('embedded')
    ? window.parent.location.href.split('#')[0]
    : new URL('../../', document.baseURI).href;
export const route = (path: string) => host + '#/' + path;
const tables = 'https://anatomy.ttuhscep.edu/anatomytables/muscles_';

// Individual muscle–nerve pairs compared with university tables. Keep a precise
// pair key so changes to one end cannot inherit the old citation.
const checks = new Set<string>();
function checked(nerve: string, muscles: string) {
  for (const muscle of muscles.split(' ')) checks.add(muscle + '/' + nerve + '-nerve');
}
checked('musculocutaneous', 'biceps-brachii brachialis coracobrachialis');
checked(
  'median',
  'flexor-carpi-radialis palmaris-longus pronator-teres flexor-digitorum-superficialis opponens-pollicis abductor-pollicis-brevis flexor-pollicis-brevis lumbricals',
);
checked('radial', 'extensor-carpi-radialis-longus triceps-brachii brachioradialis anconeus');
checked('ulnar', 'flexor-carpi-ulnaris flexor-digitorum-profundus');
checked('deep-ulnar', 'adductor-pollicis dorsal-interossei palmar-interossei lumbricals');
checked('anterior-interosseous', 'pronator-quadratus');
checked('medial-pectoral', 'pectoralis-major pectoralis-minor');
checked('lateral-pectoral', 'pectoralis-major');
checked('dorsal-scapular', 'rhomboids levator-scapulae');
checked('axillary', 'teres-minor deltoid');
checked('suprascapular', 'supraspinatus infraspinatus');
checked('thoracodorsal', 'latissimus-dorsi');
checked('long-thoracic', 'serratus-anterior');
checked('inferior-subscapular', 'subscapularis teres-major');
checked('superior-subscapular', 'subscapularis');
checked('superior-gluteal', 'gluteus-medius gluteus-minimus');
checked('femoral', 'sartorius quadriceps-femoris pectineus');
checked('obturator', 'adductor-longus adductor-brevis adductor-magnus gracilis');
checked(
  'tibial',
  'adductor-magnus biceps-femoris semitendinosus semimembranosus gastrocnemius soleus popliteus tibialis-posterior flexor-hallucis-longus flexor-digitorum-longus',
);
checked('common-fibular', 'biceps-femoris');
checked('deep-fibular', 'tibialis-anterior extensor-hallucis-longus extensor-digitorum-longus');
checked('superficial-fibular', 'fibularis-longus fibularis-brevis');
for (const pair of checks) {
  const [muscle, nerve] = pair.split('/');
  if (!getForwardRelations(muscle, 'innervated_by').some(({ targetRecord }) => targetRecord.id === nerve))
    throw Error('Muscle reference needs updating for ' + pair);
}
export const checkCount = checks.size;
export function EvidenceLink({ id }: { id: string }) {
  const checkedTargets = getForwardRelations(id, 'innervated_by')
    .filter(({ targetRecord }) => checks.has(id + '/' + targetRecord.id))
    .map(({ targetRecord }) => targetRecord.name);
  if (id === 'gluteus-maximus') checkedTargets.push('Inferior gluteal nerve');
  if (!checkedTargets.length) return null;
  const area = getStructureById(id)?.region === 'lower-limbs' ? 'lower' : 'upper';
  return (
    <div className="pair-source">
      <a href={tables + area + 'limb.html'} target="_blank" rel="noopener">
        Texas Tech muscle table ↗
      </a>
      <span>
        Also lists {checkedTargets.join(' and ').toLowerCase()}. This comparison covers the named supply only.
      </span>
      {id === 'biceps-brachii' && (
        <a href="https://www.ncbi.nlm.nih.gov/books/NBK482410/" target="_blank" rel="noopener">
          Check origins and insertion · NCBI ↗
        </a>
      )}
    </div>
  );
}
type Link = [string, string];
const ct: Record<string, string> = {
  'inferior-vena-cava': 'inferior_vena_cava',
  'aortic-arch': 'aorta',
  'abdominal-aorta': 'aorta',
  'urinary-bladder': 'urinary_bladder',
  oesophagus: 'esophagus',
  'spinal-cord-tracts': 'spinal_cord',
  'left-lung': 'lung_upper_lobe_left',
  'right-lung': 'lung_upper_lobe_right',
  'left-ventricle': 'heart',
  'right-ventricle': 'heart',
  'left-atrium': 'heart',
  'right-atrium': 'heart',
  'left-coronary-artery': 'heart',
  'right-coronary-artery': 'heart',
};
const bilateral = ['femur', 'iliopsoas', 'gluteus-maximus', 'gluteus-medius', 'gluteus-minimus'];
const organs = ['pancreas', 'liver', 'gallbladder', 'stomach', 'colon', 'spleen', 'duodenum', 'sacrum', 'sternum'];
const regions: Record<string, string> = {
  brain: 'head',
  'head-neck': 'head',
  'upper-limb': 'chest',
  thorax: 'chest',
  'abdomen-pelvis': 'abdomen',
  'lower-limbs': 'thighs',
  'back-spine': 'chest',
};
export function AtlasLinks({ id }: { id: string }) {
  const related: Link[] = [];
  const key = ct[id] || (organs.includes(id) ? id : '');
  if (key) related.push(['CT · ' + key.replaceAll('_', ' '), 'radiology/ct/' + key]);
  if (bilateral.includes(id))
    for (const side of ['left', 'right'])
      related.push(['CT · ' + side, 'radiology/ct/' + id.replaceAll('-', '_') + '_' + side]);
  if (key === 'heart') related.push(['12-lead ECG', 'physiology']);
  if (id === 'pancreas')
    related.push(
      ['Islet stain', 'microscope/islet'],
      ['β cell', 'tissue/2d-ftu-pancreas-endocrine-pancreas/Pancreatic_B_Cell'],
      ['Insulin · atom 2', 'molecule/3I40/2'],
      ['Study path', 'learn/pancreas'],
    );
  if (id === 'renal-arteries' || id === 'ureter' || id === 'start')
    related.push(['Kidney in 3D', 'body/male/VH_M_kidney'], ['Kidney to atom', 'learn/kidney']);
  const r = getStructureById(id)?.region;
  if (r === 'brain') related.push(['Brain MRI', 'radiology/mr']);
  const region = r && regions[r];
  related.push([region ? 'CT sections · ' + region : 'Head-to-foot CT', 'sections/F/' + (region || 'chest')]);
  if (id === 'start')
    related.push(
      ['Foot layers', 'lab/left-foot'],
      ['Evidence checks', 'reference/checks'],
      ['Anatomy index', 'reference'],
    );
  else {
    const structure = getStructureById(id);
    if (structure) related.push(['Find in HuBMAP', 'reference/all/' + encodeURIComponent(structure.name)]);
    if (id === 'gluteus-maximus' || id === 'biceps-brachii')
      related.push(['Evidence check', 'reference/checks/' + (id === 'gluteus-maximus' ? 'gluteal' : 'biceps')]);
  }
  return (
    <div className="atlas-links">
      <p>Other specimens · separate coordinates</p>
      <div>
        {related.map(([name, path]) => (
          <a key={path} href={route(path)} target="_top">
            {name} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
