// Every sentence on the organ pages that comes from research, with the paper it comes from.
// The quotation behind each one was looked up in the source. research/organ-pages.md says how much of it was read.
import { rhythms } from './rhythm-paths.mjs';

const book = (n, page) => ['OpenStax, Anatomy and Physiology 2e, ' + n, 'https://openstax.org/books/anatomy-and-physiology-2e/pages/' + page];
// [name, DOI or address]
export const papers = {
  heart: book('19.1', '19-1-heart-anatomy'),
  conduction: book('19.2', '19-2-cardiac-muscle-and-electrical-activity'),
  cycle: book('19.3', '19-3-cardiac-cycle'),
  rate: book('19.4', '19-4-cardiac-physiology'),
  membrane: book('3.1', '3-1-the-cell-membrane'),
  organelles: book('3.2', '3-2-the-cytoplasm-and-cellular-organelles'),
  nucleus: book('3.3', '3-3-the-nucleus-and-dna-replication'),
  fibre: book('10.2', '10-2-skeletal-muscle'),
  contraction: book('10.3', '10-3-muscle-fiber-contraction-and-relaxation'),
  legs: book('11.6', '11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs'),
  senses: book('14.1', '14-1-sensory-perception'),
  sightpath: book('14.2', '14-2-central-processing'),
  reflex: book('15.3', '15-3-central-control'),
  lungs: book('22.2', '22-2-the-lungs'),
  gases: book('22.5', '22-5-transport-of-gases'),
  torsion: ['Ordon and Loba 2026', '10.3389/abp.2026.17270'],
  length: ['Bikbov et al. 2019', '10.1371/journal.pone.0211186'],
  cones: ['Hussey et al. 2022', '10.3389/fcell.2022.878350'],
  macula: ['Koksaldi et al. 2025', '10.51329/mehdiophthal1520'],
  aqueous: ['Goel et al. 2010', '10.2174/1874364101004010052'],
  outflow: ['Lewczuk et al. 2021', '10.1111/aos.15027'],
  limbus: ['Bizheva et al. 2024', '10.1167/tvst.13.12.29'],
  ora: ['Guedes et al. 2024', '10.3390/vision8020030'],
  presbyopia: ['Davies 2026', '10.1007/s44402-026-00083-7'],
  myosin: ['UniProt P12883', 'https://www.uniprot.org/uniprotkb/P12883/entry'],
  adults: ['Kawel-Boehm et al. 2020', '10.1186/s12968-020-00683-3'],
  effort: ['Schilling et al. 2024', '10.1038/s41598-024-54164-z'],
  pulses: ['Schilling et al. 2024, tables 6 and 7', 'https://arxiv.org/abs/2311.14049v4'],
  views: ['Robinson et al. 2020', '10.1530/ERP-20-0026'],
  park: ['Park and Fishman 2017', '10.3390/jcdd4020007'],
  avb: ['Fumarulo et al. 2025', '10.3390/jcdd12080310'],
  af: ['Liu et al. 2025', '10.1186/s43556-025-00393-1'],
  flutter: ['Abdala-Lizarraga et al. 2024', '10.31083/j.rcm2501011'],
  avnrt: ['Nagashima et al. 2024', '10.1002/joa3.12976'],
  pathways: ['Park et al. 2024', '10.31083/j.rcm2503109'],
  wpw: ['Ungaro et al. 2024', '10.3390/jcdd11100324'],
  lbbb: ['Breithardt and Breithardt 2012', '10.1007/s12265-011-9344-5'],
  rbbb: ['Ikeda 2021', '10.2174/1573403X16666200708111553'],
  pvc: ['Koester et al. 2020', '10.7759/cureus.6585'],
  narrow: ['Corrado et al. 2020', '10.1136/bjsports-2018-100529'],
  fissures: ['Joshi et al. 2022', '10.7759/cureus.23121'],
  sacs: ['Ochs et al. 2004', '10.1164/rccm.200308-1107OC'],
  drift: ['Seppenwoolde et al. 2002', '10.1016/S0360-3016(02)02803-1'],
  malacia: ['Florio et al. 2025', '10.3390/children12111511'],
  drug: ['Gomatou et al. 2023', '10.3390/cancers15030841'],
  binding: ['Yan et al. 2020', '10.1021/acs.jmedchem.0c00891'],
  hela: ['Thaldar 2023', '10.1093/jlb/lsad011'],
  endosome: ['Gruenberg 2020', '10.1111/tra.12715'],
  spider: ['van der Graaf et al. 2024', '10.1038/s41597-024-03090-w'],
  discs: ['Scarcia et al. 2022', '10.3390/jpm12111810'],
  slip: ['Trinh et al. 2022', '10.3390/jcm11185450'],
  contrast: ['Javor et al. 2025', '10.3390/bioengineering12121358'],
  painless: ['Brinjikji et al. 2015', '10.3174/ajnr.A4173'],
  volunteers: ['Yamada et al. 2025', '10.22603/ssrr.2024-0087'],
  bend: ['Breen et al. 2021', '10.3389/fbioe.2021.745837'],
  backpain: ['Anderst et al. 2025', '10.1002/jsp2.70069'],
  shrink: ['Rashed et al. 2023', '10.3171/2023.6.SPINE23367'],
  count: ['Byvaltsev et al. 2023', '10.4103/jcvjs.jcvjs_149_22'],
  drawing: ['Browne and Schlehlein 2024, Human Reference Atlas', '10.48539/HBM525.TRWD.376'],
  labyrinth: ['Wimmer et al. 2019', '10.1016/j.dib.2019.104782'],
  turns: ['Agrawal et al. 2026', '10.1111/joa.70175'],
  cochlea: ['Micaletti et al. 2025', '10.1007/s10162-025-01002-2'],
  tones: ['Li et al. 2021', '10.1038/s41598-021-83225-w'],
  greenwood: ['Greenwood 1990', '10.1121/1.399052'],
  samples: ['Caffrey et al. 2019', '10.1016/j.jsb.2019.03.008'],
  signals: ['Santuz et al. 2022', '10.1371/journal.pone.0269417'],
  stride: ['Hulleck et al. 2022', '10.3389/fmedt.2022.901331'],
  hip: ['Kainz et al. 2023', '10.1371/journal.pone.0291458'],
  power: ['Bogey and Barnes 2017', '10.1186/s12984-017-0306-2'],
};
// Only the summary of these could be read. The formula of Greenwood was compared with its use in Li et al. 2021.
export const abstractOnly = ['sacs', 'drift', 'binding', 'painless', 'shrink', 'greenwood', 'samples'];

// What a part is for: [sentence, source]. The keys are those the scans use for their parts.
export const notes = {
  heart: {
    1: ['Pumps blood into the aorta and to the whole body.', 'heart'],
    2: ['Pumps blood to the lungs.', 'heart'],
    3: ['Receives blood coming back from the lungs.', 'cycle'],
    4: ['Receives blood coming back from the body.', 'cycle'],
  },
  volunteers: {
    1: ['Pumps blood into the aorta and to the whole body. The outline counts the small muscles inside the chamber as space.', ['heart', 'effort']],
    5: ['The muscle around the left ventricle, between its outer and its inner outline. The wall of the right ventricle was not outlined.', 'effort'],
    2: ['Pumps blood to the lungs.', 'heart'],
  },
  ear: { micro: ['The hollow in the bone that holds the fluid and the membranes of hearing and balance. This surface was drawn from the micro-CT.', 'labyrinth'] },
  eye: {
    sclera: ['The white outer coat. It makes up five sixths of the surface of the eye.', 'senses'],
    cornea: ['The clear front window. It lets light in and, together with the lens, focuses it on the retina.', 'senses'],
    corneo_scleral_junction: ['A ring about 1.5 mm wide between the clear cornea and the white sclera.', 'limbus'],
    aqueous_humor: ['A watery fluid between the cornea and the lens. The ciliary processes make it.', ['senses', 'aqueous']],
    iris: ['The coloured part of the eye. It makes the pupil smaller in bright light and wider in dim light.', 'senses'],
    lens: ['Focuses light on the retina together with the cornea. The zonular fibres hold it.', 'senses'],
    suspensory_ligament_of_lens: ['Fibres that link the lens to the ciliary body. They pass the force of the ciliary muscle on to the lens.', 'presbyopia'],
    ciliary_body: ['A muscular ring that the zonular fibres join to the lens. Together they bend the lens, so that it focuses light on the back of the eye.', 'senses'],
    ciliary_muscle: ['The muscle inside the ciliary body. Its force changes the shape of the lens.', 'presbyopia'],
    ciliary_processes: ['Small outgrowths of the ciliary body, about 70 in one eye and each 0.5 to 0.8 mm high. They make the aqueous humor.', ['ora', 'aqueous']],
    trabecular_meshwork: ['A porous tissue in the corner between the iris and the cornea. Most of the aqueous humor leaves the eye through it.', ['outflow', 'aqueous']],
    schlemms_canal: ['A ring-shaped channel behind the trabecular meshwork. It takes up the aqueous humor and leads it to small veins.', ['outflow', 'aqueous']],
    vitreous_humor: ['A thick fluid that fills the large space behind the lens.', 'senses'],
    retina: ['The innermost layer. Its rods and cones respond to light, and its nerve cells pass the signal on.', 'senses'],
    ora_serrata_of_retina: ['The toothed line where the retina ends at the front.', 'ora'],
    macula_lutea: ['The central area of the retina, about 5.5 mm across. This model draws it smaller, 3.9 mm.', 'macula'],
    fovea: ['A small pit in the centre of the macula. Sight is sharpest here.', ['senses', 'macula']],
    optic_disc: ['The place where the nerve fibres of the retina leave the eye. It has no rods or cones, so it is a blind spot.', 'senses'],
    optic_choroid: ['A layer full of blood vessels that supplies the eye with blood.', 'senses'],
    optic_nerve: ['Carries the signals of the retina out of the eye. The artists of this model moved it and made it twice as thick.', ['senses', 'drawing']],
  },
  muscle: {
    mitochondria: ['Make most of the ATP that a muscle uses at rest and in moderate work.', 'contraction'],
    'z-discs': ['Mark the ends of each sarcomere, the unit that contracts.', 'fibre'],
  },
  cell: {
    membrane: ['Separates the inside of the cell from its surroundings and lets only some substances through.', 'membrane'],
    nucleus: ['Stores the genetic instructions for making proteins.', 'nucleus'],
    mitochondria: ['Turn energy from nutrients into ATP, the form the cell can use.', 'organelles'],
    er: ['Its rough part makes and modifies proteins. Its smooth part makes lipids.', 'organelles'],
    golgi: ['Sorts and modifies what comes from the endoplasmic reticulum and ships it on.', 'organelles'],
    lysosomes: ['Hold enzymes that break down what the cell no longer needs.', 'organelles'],
    endosomes: ['Take in what the cell swallows. Some of it returns to the outer membrane and some goes on to be broken down.', 'endosome'],
  },
};

// The scales a radiologist used for the discs, in words
export const grades = {
  pfirrman: {
    1: ['Grade 1: on T2 the core of the disc is evenly bright.', 'discs'],
    2: ['Grade 2: on T2 the core is bright, with a dark line across its middle.', 'discs'],
    3: ['Grade 3: on T2 only the centre of the core is still bright, and its edge is darker.', 'discs'],
    4: ['Grade 4: on T2 the core is dark in the centre, and the border between core and ring is blurred.', 'discs'],
    5: ['Grade 5: on T2 the whole disc is dark, and core and ring can no longer be told apart.', 'discs'],
  },
  modic: {
    1: ['Type 1 is dark on T1 and bright on T2.', 'discs'],
    2: ['Type 2 is bright on T1. Fat has replaced the normal marrow.', 'discs'],
    3: ['Type 3 is dark on T1 and on T2. The bone has hardened.', 'discs'],
  },
  spondylolisthesis: { 1: ['Slipped vertebra: it has shifted against the one below it.', 'slip'] },
};

// Leg muscles of the walking signals
export const actions = {
  ME: ['Moves the thigh out to the side.', 'hip'],
  MA: ['Straightens the hip.', 'power'],
  FL: ['Helps to bend the hip and to move the thigh out to the side.', 'legs'],
  RF: ['One of the four muscles that straighten the knee.', 'legs'],
  VM: ['One of the four muscles that straighten the knee.', 'legs'],
  VL: ['One of the four muscles that straighten the knee.', 'legs'],
  ST: ['One of the hamstrings, which bend the knee.', 'legs'],
  BF: ['One of the hamstrings, which bend the knee.', 'legs'],
  TA: ['Raises the front of the foot.', 'legs'],
  PL: ['Pushes the front of the foot down.', 'signals'],
  GM: ['Pushes the front of the foot down.', 'signals'],
  GL: ['Pushes the front of the foot down.', 'signals'],
  SO: ['Pushes the front of the foot down.', 'signals'],
};

// Volumes of healthy hearts on MRI, tables 5 and 10 of the source: [average, lower limit, upper limit] in millilitres and percent.
// The limits lie two standard deviations from the average. The space includes the papillary muscles.
export const adults = {
  source: 'adults',
  rows: [
    { part: 1, title: 'Left ventricle', full: { men: [145, 83, 207], women: [112, 70, 155] }, empty: { men: [53, 19, 88], women: [39, 15, 64] }, share: { men: [63, 51, 76], women: [66, 52, 79] } },
    { part: 2, title: 'Right ventricle', full: { men: [166, 87, 244], women: [122, 68, 176] }, empty: { men: [73, 29, 117], women: [50, 20, 80] }, share: { men: [57, 42, 72], women: [60, 46, 74] } },
  ],
};

// How often MRI or CT finds something in people without back trouble: percent at 20 and at 80 years
export const painless = {
  source: 'painless',
  rows: [
    ['Wear of the disc', 37, 96],
    ['Bulging disc', 30, 84],
    ['Protruding disc', 29, 43],
    ['Tear in the ring of the disc', 19, 29],
  ],
};

// How far one vertebra turns against the next: [average, standard deviation] in degrees, from L1/L2 down to L5/S1
export const bends = [
  {
    id: 'forward', title: 'Forward, no back pain', source: 'bend', axis: 'x', from: 0, people: 127, course: true,
    note: 'Standing and bending forward, filmed with X-rays. 127 adults without back pain. The joint between L1 and L2 was not measured.',
    levels: [null, [9.5, 3.87], [10.6, 2.96], [10.4, 3.93], [5.7, 5.6]],
  },
  {
    id: 'both', title: 'Forward and back, back pain', source: 'backpain', axis: 'x', from: -0.5, people: 125,
    note: 'From bent back to bent forward, filmed with X-rays from two sides. 125 adults with chronic back pain.',
    levels: [[6.8, 3.1], [8.7, 3.8], [9.2, 4.5], [9.7, 5.2], [8.4, 4.9]],
  },
  {
    id: 'side', title: 'From side to side, back pain', source: 'backpain', axis: 'z', from: -0.5, people: 125,
    note: 'From one side to the other, filmed with X-rays from two sides. The same 125 adults with chronic back pain.',
    levels: [[8.8, 3.2], [9.1, 4.2], [8.4, 4.3], [5.9, 3.9], [2.7, 1.8]],
  },
];

// Where the basilar membrane answers a tone. `x` runs from the tip of the cochlea (0) to its base (1).
export const cochlea = { source: ['greenwood', 'tones'], A: 165.4, a: 2.1, k: 0.88, mm: 34.6, range: [31.5, 36.9], turns: 2.58 };
export const toneAt = (x) => cochlea.A * (10 ** (cochlea.a * x) - cochlea.k);
export const placeOf = (hz) => Math.log10(hz / cochlea.A + cochlea.k) / cochlea.a;

const heads = 'Heads of myosin pull on the thin filaments of actin, and the muscle shortens. A new ATP lets a head go, so that it can pull again.';
const common = ['Wear of the discs is common without any back pain. It was seen in 37% of people aged 20 and in 96% of people aged 80.', 'painless'];
const strides = ['The foot is on the ground for about 60% of a stride and in the air for about 40%.', 'stride'];
// The six muscles of the eye. `main` is the movement the model shows. Each text gives the main action first.
export const eyeTurns = {
  superior_rectus: { main: 'up', source: ['torsion', 'senses'], text: 'Mainly turns the eye up. It also rolls the top of the eye toward the nose and turns the eye inward. The oculomotor nerve drives it.' },
  inferior_rectus: { main: 'down', source: ['torsion', 'senses'], text: 'Mainly turns the eye down. It also rolls the top of the eye away from the nose and turns the eye inward. The oculomotor nerve drives it.' },
  medial_rectus: { main: 'inward', source: ['torsion', 'senses'], text: 'Turns the eye inward, toward the nose. The oculomotor nerve drives it.' },
  lateral_rectus: { main: 'outward', source: ['torsion', 'senses'], text: 'Turns the eye outward, away from the nose. The abducens nerve drives it.' },
  superior_oblique: { main: 'top inward', source: ['torsion', 'senses'], text: 'Mainly rolls the top of the eye toward the nose. It also turns the eye down and outward. Its tendon runs through a small pulley, the trochlea. The trochlear nerve drives it.' },
  inferior_oblique: { main: 'top outward', source: ['torsion', 'senses'], text: 'Mainly rolls the top of the eye away from the nose. It also turns the eye up and outward. The oculomotor nerve drives it.' },
};
const working = ['Knee and hip muscles take up the weight, calf muscles push off, the shin muscle starts the swing, and the muscles that bend the knee end it.', 'signals'];
const consent = ['The cells come from Henrietta Lacks, who was treated for cancer in 1951. She was never asked for consent to use them in research.', 'hela'];
const valves = ['When the ventricles contract, the mitral and tricuspid valves close first. Then the aortic and pulmonary valves are pushed open.', 'cycle'];
export const studies = {
  'heart/look/chambers': [
    ['The two atria receive the blood and push it into the ventricles below them.', 'heart'],
    ['The muscle of the left ventricle is much thicker than that of the right one, although both pump the same amount with each beat.', 'heart'],
  ],
  'heart/look/parts': [valves],
  'heart/look/valve': [['The mitral valve stands open while the left ventricle fills. It closes when the ventricle contracts.', 'cycle']],
  'heart/cut/probe': [
    ['Ultrasound guidelines measure the volume of the left ventricle in the four-chamber and the two-chamber view.', 'views'],
    ['In a cut straight across, the left ventricle is round and the right one lies in front of it like a crescent.', 'views'],
  ],
  'heart/move/beat': [valves, ['When the ventricles relax, the aortic and pulmonary valves close. Then the mitral and tricuspid valves open and the ventricles fill again.', 'cycle']],
  'heart/move/volunteers': [
    ['Fifteen healthy people took part, 7 men and 8 women, on average 55 years old.', 'effort'],
    ['Software drew the outlines. People corrected them at the fullest and at the emptiest moment of the beat.', 'effort'],
  ],
  'heart/move/exercise': [
    ['On average the hearts beat 67 times a minute at rest and 113 times during exercise.', 'pulses'],
    ['The left ventricle pumped 79 ml with each beat at rest and 90 ml during exercise, on average. Most of the extra blood came from beating faster.', 'pulses'],
    ['The blood pumped each minute is the pulse times the blood pumped with each beat.', 'rate'],
    ['The volunteers exercised lying on their backs. The effort rose until the heart beat about 110 times a minute, and then to the hardest each person could manage.', 'effort'],
    ['In three volunteers the films of the hardest effort were too poor to outline.', 'effort'],
  ],
  'heart/move/rhythm': [
    ['At rest an adult heart usually beats 60 to 100 times a minute.', 'rate'],
    ['A first-degree block delays the beat. In a second-degree block some beats are lost. In a complete block atria and ventricles beat without each other.', 'conduction'],
    ['In the Framingham study 1.6% of people had a PR interval longer than 200 ms.', 'avb'],
  ],
  'heart/zoom/levels': [
    [heads, ['contraction', 'conduction']],
    ['Most of the oxygen in blood travels in red blood cells, bound to hemoglobin. One molecule can carry four molecules of oxygen.', 'gases'],
  ],
  'lung/look/lobes': [
    ['The right lung has three lobes and the left lung has two.', 'lungs'],
    ['The grooves between the lobes are not always complete. In 70 preserved lungs, the long groove was incomplete on the outer surface in 19% of the right and 21% of the left ones.', 'fissures'],
  ],
  'lung/move/breath': [['Tumours in the lower lobes that are not attached to the chest wall or the spine moved about 12 mm up and down with each breath.', 'drift']],
  'lung/move/airway': [['In tracheobronchomalacia the soft walls of a child’s large airways collapse and close them partly or completely. Coughing, crying and breathing out hard make it worse.', 'malacia']],
  'lung/zoom/drug': [
    ['A human lung holds about 480 million air sacs. In six lungs the number ranged from 274 to 790 million.', 'sacs'],
    ['Osimertinib is given to people whose lung cancer carries certain changes in EGFR.', 'drug'],
    ['The drug forms a lasting bond with one building block of EGFR, the cysteine at place 797.', 'drug'],
    ['It binds more strongly to EGFR with the T790M change than to normal EGFR. The structure shown here is normal EGFR.', 'binding'],
  ],
  'lung/zoom/cell': [consent],
  'spine/look/patients': [
    ['Among 4,816 people with low back pain, 8.1% had a vertebra of mixed shape between the lower back and the sacrum, and 41 had six lumbar vertebrae.', 'count'],
    ['Many herniated discs shrink on their own. In 16 studies with 360 patients this happened in 13% of bulging, 53% of protruding, 70% of extruded and 93% of sequestered discs.', 'shrink'],
    common,
  ],
  'spine/look/painless': [
    ['The numbers come from 33 studies with 3,110 people who had no symptoms.', 'painless'],
    ['Its authors conclude that such findings are often part of normal ageing and must be read together with how a person feels.', 'painless'],
  ],
  'spine/cut/compare': [
    ['The five grades of disc wear describe how bright the core is on T2 and whether core and ring can be told apart.', 'discs'],
    ['Fat is bright on T1 pictures. T2 pictures bring out water.', 'contrast'],
  ],
  'spine/move/bend': [
    ['The upper joints lead when a person bends forward. After a tenth of the way L2/L3 has made about half of the turn and L5/S1 about 7%. At the end it is 26% and 16%.', 'bend'],
    ['On the way back up the joints share the turn more evenly than on the way down.', 'bend'],
    ['People differ widely. Only 7 of 125 patients followed the average pattern from level to level when they bent forward and back.', 'backpain'],
    ['In 639 volunteers without symptoms, the lower joints of the back moved less the more their discs were worn.', 'volunteers'],
  ],
  'spine/practise/herniated': [common],
  'ear/look/labyrinth': [
    ['The cochlea serves hearing. The utricle and saccule in the vestibule sense the position of the head, and the semicircular canals sense its movement.', 'senses'],
    ['The stapes passes sound to the fluid through the oval window. The membrane of the round window bulges as the fluid moves.', 'senses'],
  ],
  'ear/look/many': [
    ['In 100 donated ears the membrane that carries sound made 2.58 turns on average.', 'turns'],
    ['In MRI of eight ears the cochlea alone held about 90 mm³. The volumes on this page cover the whole labyrinth.', 'cochlea'],
  ],
  'ear/cut/scanners': [['Hospital CT cannot show the soft parts inside the cochlea.', 'turns']],
  'ear/move/tones': [
    ['High tones move the membrane near the base of the cochlea, low tones near its tip.', 'senses'],
    ['The membrane was 34.6 mm long on average and between 31.5 and 36.9 mm in the ears that were scanned.', 'tones'],
  ],
  'eye/look/inside': [
    ['In 5,707 people over 40 in Russia the eye was 23.3 mm long on average, and between 21.4 and 25.9 mm in 95% of them. From the cornea to the fovea this model measures 23.3 mm.', 'length'],
    ['The cornea and the lens bring light together on the retina.', 'senses'],
  ],
  'eye/look/muscles': [['Six muscles move the eye. They come from the bones around it and hold the eyeball at its surface.', 'senses']],
  'eye/cut/drain': [
    ['The ciliary processes make the aqueous humor. About 83 to 96% of it leaves through the trabecular meshwork and Schlemm’s canal.', ['aqueous', 'outflow']],
    ['In most forms of glaucoma the pressure inside the eye is too high and harms the optic nerve.', 'aqueous'],
  ],
  'eye/cut/back': [
    ['The human retina has about 92 million rods and 4.6 million cones. The very centre has cones only.', 'cones'],
    ['In the fovea each light cell has its own nerve cell. Toward the edge of the retina up to 50 share one.', 'senses'],
  ],
  'eye/move/focus': [['With age the lens becomes stiffer and the eye focuses less well on near things.', 'presbyopia']],
  'eye/move/pupil': [['Light in one eye makes both pupils smaller.', 'reflex']],
  'eye/zoom/levels': [
    ['The human retina has about 92 million rods and 4.6 million cones. The very centre has cones only.', 'cones'],
    ['Nerve fibres from the inner half of each retina cross to the other side of the brain.', 'sightpath'],
  ],
  'muscle/cut/fibre': [
    ['One sarcomere is about 2 µm long.', 'fibre'],
    ['At rest and in moderate work about 95% of the ATP of a muscle comes from mitochondria.', 'contraction'],
  ],
  'muscle/cut/samples': [['The collection holds samples of ten people between 22 and 81 years old.', 'samples']],
  'muscle/move/walk': [strides, working, ['In older people the bursts of muscle activity last longer than in young people.', 'signals']],
  'muscle/zoom/levels': [
    [heads, 'contraction'],
    ['The myosin of this structure, myosin-7, is found in the heart and in skeletal muscle.', 'myosin'],
  ],
  'muscle/practise/signal': [working],
};

// Everything a view states, for the review fingerprint, the agent index and the tests: [sentence, sources]
const subjects = { heart: 'heart', volunteers: 'volunteers', ear: 'ear', eye: 'eye', 'eye-drain': 'eye', 'eye-back': 'eye', muscle: 'muscle', cell: 'cell' };
export function pageFacts(view) {
  const list = [...(studies[view.key] || [])];
  if (['case', 'twin'].includes(view.kind) && subjects[view.subject]) list.push(...Object.values(notes[subjects[view.subject]]));
  if (view.subject === 'spine' && view.kind !== 'bend') for (const scale of Object.values(grades)) list.push(...Object.values(scale));
  if (view.kind === 'gaze' || view.quiz === 'turn' || view.subject === 'eye-around') list.push(...Object.values(eyeTurns).map((t) => [t.text, t.source]));
  if (view.kind === 'rhythm') for (const r of Object.values(rhythms)) list.push(...r.steps.filter((s) => s.source).map((s) => [s.text, s.source]));
  if (view.kind === 'walk' || view.quiz === 'emg') list.push(...Object.values(actions));
  if (view.kind === 'bend') list.push(...bends.map((b) => [b.note + ' ' + b.levels.map((l) => (l ? l.join(' ± ') + '°' : 'not measured')).join(', '), b.source]));
  if (view.kind === 'findings') list.push(...painless.rows.map(([name, a, b]) => [name + ': ' + a + '% at 20 years, ' + b + '% at 80 years', painless.source]));
  if (view.kind === 'tones') list.push(['Frequency = ' + cochlea.A + ' × (10^(' + cochlea.a + 'x) − ' + cochlea.k + '), x from tip to base', cochlea.source]);
  if (view.healthy) for (const r of adults.rows) list.push([r.title + ' of healthy adults, average and range. ' + [['Filled', r.full, ' ml'], ['After pumping', r.empty, ' ml'], ['Share pumped out', r.share, '%']].map(([what, by, unit]) => what + ': ' + Object.entries(by).map(([who, [mean, low, high]]) => who + ' ' + mean + ' (' + low + '–' + high + ')' + unit).join(', ')).join('. ') + '.', adults.source]);
  const seen = new Set();
  return list.filter(([text]) => !seen.has(text) && seen.add(text));
}
