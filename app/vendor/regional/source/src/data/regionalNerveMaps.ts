import {
  BRACHIAL_PLEXUS_NODES,
  type PlexusLesionNode,
} from './brachialPlexus';
import { getReverseRelations, getStructureById } from '../lib/anatomyGraph';
import type { CuratedRegionId } from '../types/anatomy';

export interface RegionalLesionNode extends PlexusLesionNode {
  region: CuratedRegionId;
  /** Optional extra structure IDs (e.g. non-muscle organs/targets) to highlight on 3D model */
  extraHighlightIds?: string[];
}

export interface NerveMapRegionMeta {
  id: CuratedRegionId;
  title: string;
  subtitle: string;
  description: string;
  defaultLesionId: string;
}

export const NERVE_MAP_REGIONS: NerveMapRegionMeta[] = [
  {
    id: 'upper-limb',
    title: 'Brachial plexus (C5–T1)',
    subtitle: 'Upper limb · Two-way lesion map',
    description:
      'Click any trunk, cord, or terminal branch to simulate a lesion and highlight affected muscles and nerves on the 3D upper limb.',
    defaultLesionId: 'musculocutaneous-nerve',
  },
  {
    id: 'lower-limbs',
    title: 'Lumbosacral plexus (L2–S3)',
    subtitle: 'Lower limb · Two-way lesion map',
    description:
      'Click any lumbar or sacral branch to simulate a lower-limb nerve injury and light up affected compartments on the 3D model.',
    defaultLesionId: 'common-fibular-nerve',
  },
  {
    id: 'head-neck',
    title: 'Cranial nerves (CN I–XII) & sympathetic chain',
    subtitle: 'Head & neck · Skull-base exit map',
    description:
      'Click any cranial nerve or the cervical sympathetic chain to inspect its skull-base foramen, lesion syndrome, and 3D targets.',
    defaultLesionId: 'facial-nerve',
  },
  {
    id: 'thorax',
    title: 'Mediastinal & thoracic wall nerves',
    subtitle: 'Thorax · Surgical nerve map',
    description:
      'Click a thoracic nerve pathway (vagus/RLN, phrenic–diaphragm, intercostal VAN, or sympathetic chain) to simulate thoracic surgical injury.',
    defaultLesionId: 'thorax-vagus-rln',
  },
  {
    id: 'abdomen-pelvis',
    title: 'Inguinal, pelvic floor & cauda equina nerves',
    subtitle: 'Abdomen & pelvis · Hernia & pelvic map',
    description:
      'Click an inguinal, pelvic, or lumbar root pathway to review hernia-repair, colorectal, and spinal emergency deficits.',
    defaultLesionId: 'ilioinguinal-nerve',
  },
  {
    id: 'back-spine',
    title: 'Spinal cord tracts & cauda equina',
    subtitle: 'Back & spine · Spinal trauma map',
    description:
      'Click a spinal cord tract or cauda equina lesion syndrome to review MRCS spinal trauma deficits and highlight the spinal column in 3D.',
    defaultLesionId: 'spine-brown-sequard',
  },
];

const UPPER_LIMB_NODES: RegionalLesionNode[] = BRACHIAL_PLEXUS_NODES.map((n) => ({
  ...n,
  region: 'upper-limb',
}));

const LOWER_LIMB_NODES: RegionalLesionNode[] = [
  {
    id: 'femoral-nerve',
    region: 'lower-limbs',
    label: 'Femoral nerve (L2–L4)',
    shortLabel: 'Femoral',
    level: 'branch',
    roots: 'L2, L3, L4',
    activeSegments: ['l2', 'l3', 'l4', 'b-fem', 'b-saph'],
    downstreamNerveIds: ['femoral-nerve'],
    directNerveRecordIds: ['femoral-nerve', 'saphenous-nerve'],
    eponymOrMechanism: 'Pelvic/retroperitoneal haematoma, femoral catheterisation, or hip surgery',
    motorSummary:
      'Paralysis of quadriceps femoris (loss of knee extension), weak hip flexion (iliacus, sartorius, pectineus).',
    sensoryDeficit: 'Anterior thigh and medial leg/foot via the saphenous nerve.',
    clinicalPicture:
      'Knee buckles on walking/descending stairs; absent patellar (L3–L4) tendon reflex.',
    source: "Last's Anatomy, 12th ed. (Lower limb: femoral nerve)",
    status: 'draft',
  },
  {
    id: 'obturator-nerve',
    region: 'lower-limbs',
    label: 'Obturator nerve (L2–L4)',
    shortLabel: 'Obturator',
    level: 'branch',
    roots: 'L2, L3, L4',
    activeSegments: ['l2', 'l3', 'l4', 'b-obt'],
    downstreamNerveIds: ['obturator-nerve'],
    directNerveRecordIds: ['obturator-nerve'],
    eponymOrMechanism: 'Pelvic lymphadenectomy, TURBT (obturator jerk), or obturator hernia',
    motorSummary:
      'Weak hip adduction (adductor longus, brevis, magnus adductor part, gracilis).',
    sensoryDeficit: 'Small cutaneous patch on the distal medial thigh (Howship–Romberg pain in obturator hernia).',
    clinicalPicture:
      'Swing-out (abducted) gait due to unopposed hip abductors; medial thigh pain on hip extension/internal rotation.',
    source: "Last's Anatomy, 12th ed. (Lower limb: medial thigh)",
    status: 'draft',
  },
  {
    id: 'lateral-femoral-cutaneous-nerve',
    region: 'lower-limbs',
    label: 'Lateral femoral cutaneous nerve (L2–L3)',
    shortLabel: 'LFCN',
    level: 'branch',
    roots: 'L2, L3',
    activeSegments: ['l2', 'l3', 'b-lfcn'],
    downstreamNerveIds: ['lateral-femoral-cutaneous-nerve'],
    directNerveRecordIds: ['lateral-femoral-cutaneous-nerve'],
    eponymOrMechanism: 'Entrapment under inguinal ligament medial to ASIS or laparoscopic hernia tacking',
    motorSummary: 'None — purely sensory nerve.',
    sensoryDeficit: 'Burning pain, paraesthesia, or numbness over the anterolateral thigh.',
    clinicalPicture:
      'Meralgia paraesthetica: classic purely sensory syndrome with preserved quadriceps strength and knee reflex.',
    source: "Gray's Anatomy, 42nd ed. (Lumbar plexus)",
    status: 'draft',
  },
  {
    id: 'saphenous-nerve',
    region: 'lower-limbs',
    label: 'Saphenous nerve (L3–L4)',
    shortLabel: 'Saphenous',
    level: 'branch',
    roots: 'L3, L4',
    activeSegments: ['l3', 'l4', 'b-fem', 'b-saph'],
    downstreamNerveIds: ['saphenous-nerve'],
    directNerveRecordIds: ['saphenous-nerve'],
    eponymOrMechanism: 'Great saphenous vein stripping below the knee or medial knee arthroscopy',
    motorSummary: 'None — purely cutaneous terminal branch of femoral nerve.',
    sensoryDeficit: 'Medial aspect of the leg down to the medial malleolus and medial border of the foot.',
    clinicalPicture:
      'Post-operative numbness or neuroma along the medial shin with intact ankle/knee motor function.',
    source: "Last's Anatomy, 12th ed. (Lower limb: leg)",
    status: 'draft',
  },
  {
    id: 'superior-gluteal-nerve',
    region: 'lower-limbs',
    label: 'Superior gluteal nerve (L4–S1)',
    shortLabel: 'Sup. gluteal',
    level: 'branch',
    roots: 'L4, L5, S1',
    activeSegments: ['l4', 'l5', 's1', 'b-sgl'],
    downstreamNerveIds: ['superior-gluteal-nerve'],
    directNerveRecordIds: ['superior-gluteal-nerve'],
    eponymOrMechanism: 'Lateral (Hardinge) hip approach >5 cm proximal to greater trochanter or misplaced IM injection',
    motorSummary: 'Paralysis of gluteus medius, gluteus minimus, and tensor fasciae latae (hip abductors).',
    sensoryDeficit: 'None — purely motor nerve.',
    clinicalPicture:
      'Positive Trendelenburg sign (contralateral hemipelvis drops on single-leg stance) and Trendelenburg lurch.',
    source: "Last's Anatomy, 12th ed. (Lower limb: gluteal region)",
    status: 'draft',
  },
  {
    id: 'sciatic-nerve',
    region: 'lower-limbs',
    label: 'Sciatic nerve (L4–S3)',
    shortLabel: 'Sciatic',
    level: 'trunk',
    roots: 'L4, L5, S1, S2, S3',
    activeSegments: ['l4', 'l5', 's1', 's2', 's3', 't-sci', 'b-tib', 'b-cfn', 'b-dfn', 'b-sfn'],
    downstreamNerveIds: ['sciatic-nerve', 'tibial-nerve', 'common-fibular-nerve', 'deep-fibular-nerve', 'superficial-fibular-nerve'],
    directNerveRecordIds: ['sciatic-nerve', 'tibial-nerve', 'common-fibular-nerve'],
    eponymOrMechanism: 'Posterior hip dislocation, acetabular fracture, or inferomedial gluteal IM injection',
    motorSummary:
      'Paralysis of all hamstrings and all muscles below the knee (dorsiflexors, evertors, plantarflexors, invertors).',
    sensoryDeficit: 'All sensation below the knee EXCEPT the medial strip (saphenous nerve).',
    clinicalPicture:
      'Complete flail foot with absent ankle jerk; partial sciatic injuries usually affect the lateral common fibular fibres first.',
    source: "Last's Anatomy, 12th ed. (Lower limb: gluteal region)",
    status: 'draft',
  },
  {
    id: 'tibial-nerve',
    region: 'lower-limbs',
    label: 'Tibial nerve (L4–S3)',
    shortLabel: 'Tibial',
    level: 'branch',
    roots: 'L4, L5, S1, S2, S3',
    activeSegments: ['l4', 'l5', 's1', 's2', 's3', 't-sci', 'b-tib'],
    downstreamNerveIds: ['tibial-nerve'],
    directNerveRecordIds: ['tibial-nerve'],
    eponymOrMechanism: 'Popliteal fossa trauma/Baker cyst or tarsal tunnel compression behind medial malleolus',
    motorSummary:
      'Loss of ankle plantarflexion (gastrocnemius, soleus), weak inversion (tibialis posterior), and loss of toe flexion.',
    sensoryDeficit: 'Sole of the foot (medial and lateral plantar nerves) — high risk of plantar ulceration.',
    clinicalPicture:
      'Calcaneovalgus deformity (foot held dorsiflexed and everted), inability to stand on tiptoes, absent ankle jerk.',
    source: "Last's Anatomy, 12th ed. (Lower limb: posterior leg)",
    status: 'draft',
  },
  {
    id: 'common-fibular-nerve',
    region: 'lower-limbs',
    label: 'Common fibular nerve (L4–S2)',
    shortLabel: 'Common fibular',
    level: 'branch',
    roots: 'L4, L5, S1, S2',
    activeSegments: ['l4', 'l5', 's1', 's2', 't-sci', 'b-cfn', 'b-dfn', 'b-sfn'],
    downstreamNerveIds: ['common-fibular-nerve', 'deep-fibular-nerve', 'superficial-fibular-nerve'],
    directNerveRecordIds: ['common-fibular-nerve', 'deep-fibular-nerve', 'superficial-fibular-nerve'],
    eponymOrMechanism: 'Fibular neck fracture, tight below-knee plaster cast, or lithotomy stirrup compression',
    motorSummary:
      'Paralysis of anterior (dorsiflexors) and lateral (evertors) leg compartments — foot hangs plantarflexed and inverted.',
    sensoryDeficit: 'Anterolateral lower leg and entire dorsum of the foot (including 1st web space).',
    clinicalPicture:
      'Most common lower-limb nerve palsy: classic foot drop with high-stepping gait and preserved ankle jerk.',
    source: "Last's Anatomy, 12th ed. (Lower limb: leg)",
    status: 'draft',
  },
  {
    id: 'deep-fibular-nerve',
    region: 'lower-limbs',
    label: 'Deep fibular nerve (L4–S1)',
    shortLabel: 'Deep fibular',
    level: 'branch',
    roots: 'L4, L5, S1',
    activeSegments: ['l4', 'l5', 's1', 't-sci', 'b-cfn', 'b-dfn'],
    downstreamNerveIds: ['deep-fibular-nerve'],
    directNerveRecordIds: ['deep-fibular-nerve'],
    eponymOrMechanism: 'Acute anterior leg compartment syndrome (tibial shaft fracture)',
    motorSummary: 'Weak ankle dorsiflexion (tibialis anterior) and toe extension (EHL, EDL); eversion is SPARED.',
    sensoryDeficit: 'Strictly the first dorsal web space between great toe and second toe.',
    clinicalPicture:
      'First web-space numbness plus foot drop with intact foot eversion — hallmark sign of anterior compartment syndrome.',
    source: "Last's Anatomy, 12th ed. (Lower limb: anterior leg)",
    status: 'draft',
  },
  {
    id: 'superficial-fibular-nerve',
    region: 'lower-limbs',
    label: 'Superficial fibular nerve (L5–S1)',
    shortLabel: 'Sup. fibular',
    level: 'branch',
    roots: 'L5, S1',
    activeSegments: ['l5', 's1', 't-sci', 'b-cfn', 'b-sfn'],
    downstreamNerveIds: ['superficial-fibular-nerve'],
    directNerveRecordIds: ['superficial-fibular-nerve'],
    eponymOrMechanism: 'Lateral compartment syndrome, fibular shaft surgery, or lateral ankle arthroscopy',
    motorSummary: 'Loss of foot eversion (fibularis longus and brevis); dorsiflexion is SPARED.',
    sensoryDeficit: 'Lower anterolateral leg and dorsum of foot (sparing the 1st web space and lateral border).',
    clinicalPicture: 'Recurrent ankle inversion sprains with dorsal foot paraesthesia and no foot drop.',
    source: "Last's Anatomy, 12th ed. (Lower limb: lateral leg)",
    status: 'draft',
  },
];

const HEAD_NECK_NODES: RegionalLesionNode[] = [
  {
    id: 'optic-nerve',
    region: 'head-neck',
    label: 'Optic nerve & chiasm (CN II)',
    shortLabel: 'CN II Optic',
    level: 'branch',
    roots: 'Optic canal',
    activeSegments: ['cn-2'],
    downstreamNerveIds: ['optic-nerve'],
    directNerveRecordIds: ['optic-nerve'],
    eponymOrMechanism: 'Pituitary adenoma (chiasm), orbital apex fracture, or optic neuritis',
    motorSummary: 'None (purely special sensory for vision; afferent limb of pupillary light reflex).',
    sensoryDeficit: 'Monocular blindness (nerve) or bitemporal hemianopia (central chiasm).',
    clinicalPicture: 'Relative afferent pupillary defect (Marcus Gunn pupil) on swinging flashlight test.',
    source: "Gray's Anatomy, 42nd ed. (Cranial nerves: CN II)",
    status: 'draft',
  },
  {
    id: 'oculomotor-nerve',
    region: 'head-neck',
    label: 'Oculomotor nerve (CN III)',
    shortLabel: 'CN III',
    level: 'branch',
    roots: 'Sup. orbital fissure',
    activeSegments: ['cn-3', 'cav-sinus'],
    downstreamNerveIds: ['oculomotor-nerve'],
    directNerveRecordIds: ['oculomotor-nerve'],
    eponymOrMechanism: 'Posterior communicating artery aneurysm or uncal herniation (surgical 3rd nerve palsy)',
    motorSummary: 'Paralysis of levator palpebrae superioris and all extraocular muscles EXCEPT LR6 and SO4.',
    sensoryDeficit: 'None; loss of parasympathetic pupillary constriction causes a fixed dilated pupil.',
    clinicalPicture: 'Complete ptosis, "down and out" eye, and a fixed dilated pupil in compressive lesions.',
    source: "Last's Anatomy, 12th ed. (Head & neck: cranial nerves)",
    status: 'draft',
  },
  {
    id: 'trochlear-nerve',
    region: 'head-neck',
    label: 'Trochlear nerve (CN IV)',
    shortLabel: 'CN IV',
    level: 'branch',
    roots: 'Sup. orbital fissure',
    activeSegments: ['cn-4', 'cav-sinus'],
    downstreamNerveIds: ['trochlear-nerve'],
    directNerveRecordIds: ['trochlear-nerve'],
    eponymOrMechanism: 'Closed head trauma (shearing along longest intracranial dorsal course)',
    motorSummary: 'Paralysis of superior oblique (loss of depression in adduction and intorsion).',
    sensoryDeficit: 'None.',
    clinicalPicture: 'Vertical diplopia worse walking downstairs or reading; compensatory head tilt AWAY from affected side.',
    source: "Last's Anatomy, 12th ed. (Head & neck: orbit)",
    status: 'draft',
  },
  {
    id: 'trigeminal-nerve',
    region: 'head-neck',
    label: 'Trigeminal nerve (CN V1–V3)',
    shortLabel: 'CN V',
    level: 'branch',
    roots: 'SOF / Rot. / Ovale',
    activeSegments: ['cn-5', 'cav-sinus'],
    downstreamNerveIds: ['trigeminal-nerve'],
    directNerveRecordIds: ['trigeminal-nerve'],
    eponymOrMechanism: 'Mandibular fracture (inferior alveolar), wisdom tooth / submandibular surgery (lingual), or microvascular compression',
    motorSummary: 'Weakness of muscles of mastication (masseter, temporalis, pterygoids); jaw deviates TOWARDS lesion on opening.',
    sensoryDeficit: 'Facial sensation (V1–V3), absent corneal reflex afferent limb (V1), anterior 2/3 tongue sensation (lingual V3).',
    clinicalPicture: 'Loss of corneal blink reflex or numbness of chin (mental nerve) after mandibular body fracture.',
    source: "Gray's Anatomy, 42nd ed. (Cranial nerves: CN V)",
    status: 'draft',
  },
  {
    id: 'abducens-nerve',
    region: 'head-neck',
    label: 'Abducens nerve (CN VI)',
    shortLabel: 'CN VI',
    level: 'branch',
    roots: 'Sup. orbital fissure',
    activeSegments: ['cn-6', 'cav-sinus'],
    downstreamNerveIds: ['abducens-nerve'],
    directNerveRecordIds: ['abducens-nerve'],
    eponymOrMechanism: 'Raised intracranial pressure (false localising sign) or cavernous sinus thrombosis',
    motorSummary: 'Paralysis of lateral rectus (loss of ipsilateral eye abduction).',
    sensoryDeficit: 'None.',
    clinicalPicture: 'Convergent strabismus and horizontal diplopia maximal on looking toward the affected side.',
    source: "Last's Anatomy, 12th ed. (Head & neck: cranial nerves)",
    status: 'draft',
  },
  {
    id: 'facial-nerve',
    region: 'head-neck',
    label: 'Facial nerve (CN VII)',
    shortLabel: 'CN VII Facial',
    level: 'branch',
    roots: 'IAM → Stylomastoid',
    activeSegments: ['cn-7'],
    downstreamNerveIds: ['facial-nerve'],
    directNerveRecordIds: ['facial-nerve'],
    eponymOrMechanism: 'Bell palsy, parotidectomy, petrous temporal fracture, or submandibular incision (marginal mandibular)',
    motorSummary: 'LMN ipsilateral paralysis of ALL facial expression muscles including forehead (orbicularis oculi, buccinator, orbicularis oris).',
    sensoryDeficit: 'Loss of taste to anterior 2/3 of tongue (chorda tympani) and hyperacusis (stapedius) if proximal to stylomastoid foramen.',
    clinicalPicture: 'Facial droop, inability to close eye (risk of exposure keratitis), loss of nasolabial fold and forehead creases.',
    source: "Last's Anatomy, 12th ed. (Head & neck: parotid region)",
    status: 'draft',
  },
  {
    id: 'vestibulocochlear-nerve',
    region: 'head-neck',
    label: 'Vestibulocochlear nerve (CN VIII)',
    shortLabel: 'CN VIII',
    level: 'branch',
    roots: 'Internal acoustic meatus',
    activeSegments: ['cn-8'],
    downstreamNerveIds: ['vestibulocochlear-nerve'],
    directNerveRecordIds: ['vestibulocochlear-nerve'],
    eponymOrMechanism: 'Vestibular schwannoma (cerebellopontine angle tumour) or petrous fracture',
    motorSummary: 'None (purely special sensory for hearing and balance).',
    sensoryDeficit: 'Unilateral sensorineural hearing loss, tinnitus, and vestibular imbalance/vertigo.',
    clinicalPicture: 'CPA syndrome: progressive CN VIII loss followed by absent corneal reflex (CN V) and facial weakness (CN VII).',
    source: "Last's Anatomy, 12th ed. (Head & neck: cranial nerves)",
    status: 'draft',
  },
  {
    id: 'glossopharyngeal-nerve',
    region: 'head-neck',
    label: 'Glossopharyngeal nerve (CN IX)',
    shortLabel: 'CN IX',
    level: 'branch',
    roots: 'Jugular foramen',
    activeSegments: ['cn-9', 'jug-foramen'],
    downstreamNerveIds: ['glossopharyngeal-nerve'],
    directNerveRecordIds: ['glossopharyngeal-nerve'],
    eponymOrMechanism: 'Jugular foramen syndrome (glomus jugulare tumour) or tonsillectomy bed injury',
    motorSummary: 'Stylopharyngeus (minimal isolated motor deficit); loss of parotid secretomotor output.',
    sensoryDeficit: 'Loss of sensation and taste on posterior 1/3 of tongue and absent afferent gag reflex.',
    clinicalPicture: 'Absent ipsilateral gag reflex on pharyngeal touch with preserved swallowing motor when CN X intact.',
    source: "Gray's Anatomy, 42nd ed. (Cranial nerves: CN IX)",
    status: 'draft',
  },
  {
    id: 'vagus-nerve',
    region: 'head-neck',
    label: 'Vagus & recurrent laryngeal nerve (CN X)',
    shortLabel: 'CN X Vagus',
    level: 'branch',
    roots: 'Jugular foramen',
    activeSegments: ['cn-10', 'jug-foramen'],
    downstreamNerveIds: ['vagus-nerve'],
    directNerveRecordIds: ['vagus-nerve'],
    eponymOrMechanism: 'Thyroidectomy (RLN / external laryngeal), carotid endarterectomy, or apical lung tumour',
    motorSummary: 'Paralysis of posterior cricoarytenoid (sole vocal cord abductor) and pharyngeal/palatal muscles.',
    sensoryDeficit: 'Loss of laryngeal mucosa sensation above (SLN) or below (RLN) the vocal folds.',
    clinicalPicture: 'Unilateral RLN palsy → hoarseness & bovine cough; bilateral RLN palsy → adducted cords & acute airway stridor. High CN X palsy → uvula deviates AWAY from lesion.',
    source: "Last's Anatomy, 12th ed. (Head & neck: vagus nerve)",
    status: 'draft',
  },
  {
    id: 'accessory-nerve',
    region: 'head-neck',
    label: 'Spinal accessory nerve (CN XI)',
    shortLabel: 'CN XI',
    level: 'branch',
    roots: 'Jugular foramen',
    activeSegments: ['cn-11', 'jug-foramen'],
    downstreamNerveIds: ['accessory-nerve'],
    directNerveRecordIds: ['accessory-nerve'],
    eponymOrMechanism: 'Posterior triangle lymph node biopsy (superficial on levator scapulae) or radical neck dissection',
    motorSummary: 'Paralysis of sternocleidomastoid and trapezius.',
    sensoryDeficit: 'None — purely motor nerve.',
    clinicalPicture: 'Dropped shoulder, weakness of arm abduction above 90°, lateral scapular winging, and weak contralateral head turn.',
    source: "Last's Anatomy, 12th ed. (Head & neck: posterior triangle)",
    status: 'draft',
  },
  {
    id: 'hypoglossal-nerve',
    region: 'head-neck',
    label: 'Hypoglossal nerve (CN XII)',
    shortLabel: 'CN XII',
    level: 'branch',
    roots: 'Hypoglossal canal',
    activeSegments: ['cn-12'],
    downstreamNerveIds: ['hypoglossal-nerve'],
    directNerveRecordIds: ['hypoglossal-nerve'],
    eponymOrMechanism: 'Carotid endarterectomy or submandibular gland excision',
    motorSummary: 'Paralysis of ipsilateral genioglossus and all intrinsic/extrinsic tongue muscles (except palatoglossus).',
    sensoryDeficit: 'None — purely motor nerve.',
    clinicalPicture: 'Ipsilateral tongue wasting and fasciculation; protruded tongue deviates TOWARDS the side of the lesion.',
    source: "Last's Anatomy, 12th ed. (Head & neck: tongue)",
    status: 'draft',
  },
  {
    id: 'cervical-sympathetic-trunk',
    region: 'head-neck',
    label: 'Cervical sympathetic trunk (Horner)',
    shortLabel: 'Sympathetic',
    level: 'trunk',
    roots: 'T1 → Sup. cervical',
    activeSegments: ['symp'],
    downstreamNerveIds: ['cervical-sympathetic-trunk'],
    directNerveRecordIds: ['cervical-sympathetic-trunk'],
    eponymOrMechanism: 'Pancoast tumour, carotid artery dissection, central line trauma, or T1 root avulsion',
    motorSummary: 'Loss of superior tarsal (Müller) smooth muscle and dilator pupillae.',
    sensoryDeficit: 'None; loss of sympathetic sudomotor fibres causes facial anhidrosis.',
    clinicalPicture: "Classic Horner's syndrome triad: ipsilateral partial ptosis, miosis (small pupil), and hemifacial anhidrosis.",
    source: "Last's Anatomy, 12th ed. (Head & neck: autonomic nerves)",
    status: 'draft',
  },
];

const THORAX_NODES: RegionalLesionNode[] = [
  {
    id: 'thorax-vagus-rln',
    region: 'thorax',
    label: 'Left vagus & recurrent laryngeal loop (CN X)',
    shortLabel: 'Vagus / Left RLN',
    level: 'branch',
    roots: 'CN X · T4 arch',
    activeSegments: ['th-vagus', 'th-rln'],
    downstreamNerveIds: ['vagus-nerve'],
    directNerveRecordIds: ['vagus-nerve'],
    extraHighlightIds: ['aortic-arch', 'oesophagus'],
    eponymOrMechanism: 'Left apical/hilar lung cancer, aortic arch aneurysm, or thoracic oesophagectomy',
    motorSummary: 'Left vocal fold paralysis (all intrinsic laryngeal muscles except cricothyroid); vagal trunk injury slows gastric emptying.',
    sensoryDeficit: 'Subglottic laryngeal mucosa sensation on the left.',
    clinicalPicture: 'Hoarseness and weak bovine cough in a smoker or thoracic aneurysm patient (Ortner cardiovocal syndrome if compressed by enlarged left atrium).',
    source: "Last's Anatomy, 12th ed. (Thorax: superior mediastinum)",
    status: 'draft',
  },
  {
    id: 'thorax-diaphragm-phrenic',
    region: 'thorax',
    label: 'Phrenic nerve pathway (C3–C5 → Diaphragm)',
    shortLabel: 'Phrenic (C3–C5)',
    level: 'branch',
    roots: 'C3, C4, C5',
    activeSegments: ['th-phrenic'],
    downstreamNerveIds: [],
    directNerveRecordIds: [],
    extraHighlightIds: ['diaphragm', 'superior-vena-cava'],
    schematicOnlyInModel: true,
    eponymOrMechanism: 'Cardiac surgery cold cardioplegia, mediastinal tumour, or neck surgery on scalenus anterior',
    motorSummary: 'Unilateral hemidiaphragm paralysis (descends anterior to lung hilum on pericardium to supply diaphragm).',
    sensoryDeficit: 'Central diaphragmatic pleura/peritoneum refers irritation pain to the C4 shoulder tip (Kehr sign).',
    clinicalPicture: 'Elevated hemidiaphragm on CXR with paradoxical upward movement on sniff fluoroscopy.',
    source: "Gray's Anatomy, 42nd ed. (Thorax: diaphragm)",
    status: 'draft',
  },
  {
    id: 'intercostal-nerves',
    region: 'thorax',
    label: 'Intercostal nerves (T1–T11 VAN bundle)',
    shortLabel: 'Intercostal (VAN)',
    level: 'branch',
    roots: 'T1–T11',
    activeSegments: ['th-ic'],
    downstreamNerveIds: ['intercostal-nerves'],
    directNerveRecordIds: ['intercostal-nerves'],
    eponymOrMechanism: 'Chest drain placed at inferior rib border, thoracotomy retraction, or rib fracture',
    motorSummary: 'Segmental paralysis of intercostal muscles (and lower abdominal wall for T7–T11).',
    sensoryDeficit: 'Dermatomal band numbness or chronic post-thoracotomy neuropathic pain (T4 nipple, T6 xiphoid, T10 umbilicus).',
    clinicalPicture: 'Always insert chest drains just ABOVE the upper border of the lower rib to avoid the subcostal VAN neurovascular bundle.',
    source: "Last's Anatomy, 12th ed. (Thorax: thoracic wall)",
    status: 'draft',
  },
  {
    id: 'thorax-sympathetic-chain',
    region: 'thorax',
    label: 'Thoracic sympathetic chain & stellate ganglion',
    shortLabel: 'Sympathetic chain',
    level: 'trunk',
    roots: 'T1–T12',
    activeSegments: ['th-symp'],
    downstreamNerveIds: ['cervical-sympathetic-trunk'],
    directNerveRecordIds: ['cervical-sympathetic-trunk'],
    extraHighlightIds: ['first-rib'],
    eponymOrMechanism: 'Pancoast tumour at lung apex or thoracoscopic T2–T3 sympathectomy for palmar hyperhidrosis',
    motorSummary: 'Loss of sympathetic vasomotor/sudomotor tone to upper limb and face (T1).',
    sensoryDeficit: 'None (purely sympathetic autonomic efferents and visceral afferents).',
    clinicalPicture: "Horner's syndrome if stellate/T1 ganglion is damaged; warm, dry hands after T2–T3 sympathectomy.",
    source: "Gray's Anatomy, 42nd ed. (Thorax: posterior mediastinum)",
    status: 'draft',
  },
];

const ABDOMEN_PELVIS_NODES: RegionalLesionNode[] = [
  {
    id: 'ilioinguinal-nerve',
    region: 'abdomen-pelvis',
    label: 'Ilioinguinal nerve (L1)',
    shortLabel: 'Ilioinguinal',
    level: 'branch',
    roots: 'L1',
    activeSegments: ['ab-l1', 'ab-ilioing'],
    downstreamNerveIds: ['ilioinguinal-nerve'],
    directNerveRecordIds: ['ilioinguinal-nerve'],
    extraHighlightIds: ['external-oblique', 'internal-oblique'],
    eponymOrMechanism: 'Open Lichtenstein inguinal hernia repair (mesh entrapment on anterior cord surface)',
    motorSummary: 'Minor lower fibres of internal oblique and transversus abdominis (conjoint tendon).',
    sensoryDeficit: 'Upper medial thigh, root of penis, and anterior scrotum or labium majus.',
    clinicalPicture: 'Most common cause of chronic post-herniorrhaphy groin neuralgia (burning pain radiating to scrotum/labium).',
    source: "Last's Anatomy, 12th ed. (Abdomen: inguinal canal)",
    status: 'draft',
  },
  {
    id: 'iliohypogastric-nerve',
    region: 'abdomen-pelvis',
    label: 'Iliohypogastric nerve (L1)',
    shortLabel: 'Iliohypogastric',
    level: 'branch',
    roots: 'L1',
    activeSegments: ['ab-l1', 'ab-iliohypo'],
    downstreamNerveIds: ['iliohypogastric-nerve'],
    directNerveRecordIds: ['iliohypogastric-nerve'],
    extraHighlightIds: ['transversus-abdominis'],
    eponymOrMechanism: 'Pfannenstiel incision, Lanz/gridiron appendicectomy, or laparoscopic port placement',
    motorSummary: 'Lower fibres of internal oblique and transversus abdominis (can predispose to direct inguinal hernia).',
    sensoryDeficit: 'Suprapubic skin and superolateral gluteal skin.',
    clinicalPicture: 'Suprapubic neuropathic pain or numbness medial to the ASIS after lower abdominal surgery.',
    source: "Gray's Anatomy, 42nd ed. (Abdomen: nerves)",
    status: 'draft',
  },
  {
    id: 'genitofemoral-nerve',
    region: 'abdomen-pelvis',
    label: 'Genitofemoral nerve (L1–L2)',
    shortLabel: 'Genitofemoral',
    level: 'branch',
    roots: 'L1, L2',
    activeSegments: ['ab-l1', 'ab-l2', 'ab-genfem'],
    downstreamNerveIds: ['genitofemoral-nerve'],
    directNerveRecordIds: ['genitofemoral-nerve'],
    eponymOrMechanism: 'Laparoscopic TEP/TAPP hernia mesh tacking in the "triangle of pain" or psoas abscess',
    motorSummary: 'Loss of cremaster muscle contraction (efferent limb of the cremasteric reflex).',
    sensoryDeficit: 'Skin over the femoral triangle (femoral branch) and anterior scrotum/labium (genital branch).',
    clinicalPicture: 'Absent cremasteric reflex with groin/anterior thigh paraesthesia after laparoscopic hernia repair.',
    source: "Gray's Anatomy, 42nd ed. (Posterior abdominal wall: nerves)",
    status: 'draft',
  },
  {
    id: 'pudendal-nerve',
    region: 'abdomen-pelvis',
    label: 'Pudendal nerve (S2–S4)',
    shortLabel: 'Pudendal',
    level: 'branch',
    roots: 'S2, S3, S4',
    activeSegments: ['ab-s234', 'ab-pud'],
    downstreamNerveIds: ['pudendal-nerve'],
    directNerveRecordIds: ['pudendal-nerve'],
    eponymOrMechanism: 'Obstetric stretch injury, pelvic floor surgery, or Alcock canal compression at ischial spine',
    motorSummary: 'Weakness of external anal sphincter, external urethral sphincter, and perineal muscles.',
    sensoryDeficit: 'Perineum, external genitalia, and anal canal BELOW the dentate line.',
    clinicalPicture: 'Faecal/urinary stress incontinence and perineal sensory loss; blocked transvaginally at the ischial spine.',
    source: "Last's Anatomy, 12th ed. (Pelvis: perineum)",
    status: 'draft',
  },
  {
    id: 'cauda-equina',
    region: 'abdomen-pelvis',
    label: 'Cauda equina (L2–Co1 roots)',
    shortLabel: 'Cauda equina',
    level: 'root',
    roots: 'L2–S5',
    activeSegments: ['ab-l1', 'ab-l2', 'ab-s234', 'ab-cauda'],
    downstreamNerveIds: ['cauda-equina', 'pudendal-nerve'],
    directNerveRecordIds: ['cauda-equina'],
    extraHighlightIds: ['lumbar-vertebrae', 'urinary-bladder'],
    eponymOrMechanism: 'Acute central L4/L5 or L5/S1 intervertebral disc herniation, epidural abscess, or metastasis',
    motorSummary: 'Lower motor neuron bilateral leg weakness and reduced/absent resting & voluntary anal sphincter tone.',
    sensoryDeficit: 'Saddle anaesthesia (S2–S4 perianal, perineal, and inner buttock skin).',
    clinicalPicture: 'Surgical emergency: painless urinary retention with overflow incontinence + saddle numbness + bilateral sciatica → urgent MRI & decompression.',
    source: "Last's Anatomy, 12th ed. (Back: spinal cord)",
    status: 'draft',
  },
];

const BACK_SPINE_NODES: RegionalLesionNode[] = [
  {
    id: 'spine-brown-sequard',
    region: 'back-spine',
    label: 'Brown–Séquard syndrome (cord hemisection)',
    shortLabel: 'Brown–Séquard',
    level: 'trunk',
    roots: 'Lateral half of cord',
    activeSegments: ['sp-cst', 'sp-dc', 'sp-stt'],
    downstreamNerveIds: ['spinal-cord-tracts'],
    directNerveRecordIds: ['spinal-cord-tracts'],
    extraHighlightIds: ['thoracic-vertebrae'],
    eponymOrMechanism: 'Penetrating spinal injury (stab/gunshot) or asymmetric extradural mass',
    motorSummary: 'Ipsilateral upper motor neuron paralysis (lateral corticospinal tract) below the level of injury.',
    sensoryDeficit: 'Ipsilateral loss of vibration/proprioception (dorsal columns) + contralateral loss of pain/temperature (spinothalamic) starting 1–2 levels below.',
    clinicalPicture: 'Classic dissociated sensory loss with ipsilateral spastic hemiparesis — best prognosis of incomplete cord syndromes.',
    source: "Last's Anatomy, 12th ed. (Back: spinal cord)",
    status: 'draft',
  },
  {
    id: 'spine-anterior-cord',
    region: 'back-spine',
    label: 'Anterior cord syndrome (anterior spinal artery)',
    shortLabel: 'Anterior cord',
    level: 'trunk',
    roots: 'Anterior 2/3 of cord',
    activeSegments: ['sp-cst', 'sp-stt'],
    downstreamNerveIds: ['spinal-cord-tracts'],
    directNerveRecordIds: ['spinal-cord-tracts'],
    extraHighlightIds: ['thoracic-vertebrae'],
    eponymOrMechanism: 'Thoracoabdominal aortic aneurysm repair (artery of Adamkiewicz) or flexion burst fracture',
    motorSummary: 'Bilateral loss of motor power below the lesion (bilateral corticospinal tracts).',
    sensoryDeficit: 'Bilateral loss of pain and temperature (spinothalamic tracts); vibration and proprioception (dorsal columns) are SPARED.',
    clinicalPicture: 'Worst prognosis of incomplete spinal cord syndromes; dorsal columns survive via paired posterior spinal arteries.',
    source: "Gray's Anatomy, 42nd ed. (Neuroanatomy: spinal cord)",
    status: 'draft',
  },
  {
    id: 'spine-central-cord',
    region: 'back-spine',
    label: 'Central cord syndrome (cervical hyperextension)',
    shortLabel: 'Central cord',
    level: 'trunk',
    roots: 'Cervical C4–C7 central',
    activeSegments: ['sp-cst', 'sp-stt'],
    downstreamNerveIds: ['spinal-cord-tracts'],
    directNerveRecordIds: ['spinal-cord-tracts'],
    extraHighlightIds: ['cervical-vertebrae'],
    eponymOrMechanism: 'Hyperextension fall in an older patient with cervical spondylosis (buckling of ligamentum flavum)',
    motorSummary: 'Upper-limb weakness disproportionately GREATER than lower-limb weakness (medial cervical corticospinal fibres hit first).',
    sensoryDeficit: 'Cape-like loss of pain and temperature across the shoulders/arms (decussating anterior white commissure fibres).',
    clinicalPicture: 'Most common incomplete spinal cord injury; variable bladder dysfunction with sacral sparing.',
    source: "Last's Anatomy, 12th ed. (Back: cervical spine)",
    status: 'draft',
  },
  {
    id: 'spine-cauda-equina',
    region: 'back-spine',
    label: 'Cauda equina syndrome (L2–S5 roots)',
    shortLabel: 'Cauda equina',
    level: 'root',
    roots: 'Below conus (L1/L2)',
    activeSegments: ['sp-cauda'],
    downstreamNerveIds: ['cauda-equina'],
    directNerveRecordIds: ['cauda-equina'],
    extraHighlightIds: ['lumbar-vertebrae'],
    eponymOrMechanism: 'Acute central L4/L5 or L5/S1 disc prolapse, epidural abscess, or metastatic compression',
    motorSummary: 'Lower motor neuron bilateral leg weakness, reduced ankle jerks, and lax anal sphincter tone.',
    sensoryDeficit: 'Saddle anaesthesia across S2–S4 perianal, perineal, and inner buttock dermatomes.',
    clinicalPicture: 'Neurosurgical emergency: painless urinary retention + saddle numbness + bilateral sciatica → urgent MRI & surgical decompression.',
    source: "Last's Anatomy, 12th ed. (Back: spinal cord)",
    status: 'draft',
  },
];

export const ALL_LESION_NODES: RegionalLesionNode[] = [
  ...UPPER_LIMB_NODES,
  ...LOWER_LIMB_NODES,
  ...HEAD_NECK_NODES,
  ...THORAX_NODES,
  ...ABDOMEN_PELVIS_NODES,
  ...BACK_SPINE_NODES,
];

const lesionById = new Map<string, RegionalLesionNode>(ALL_LESION_NODES.map((n) => [n.id, n]));

export function getLesionNodesForRegion(region: CuratedRegionId): RegionalLesionNode[] {
  return ALL_LESION_NODES.filter((n) => n.region === region);
}

export function getRegionalLesionById(id: string): RegionalLesionNode | null {
  return lesionById.get(id) ?? null;
}

export function getNerveMapRegionMeta(region: CuratedRegionId): NerveMapRegionMeta {
  return NERVE_MAP_REGIONS.find((r) => r.id === region) ?? NERVE_MAP_REGIONS[0];
}

export function getAffectedMusclesForRegionalLesion(
  lesionId: string
): Array<{ id: string; name: string; extent?: string }> {
  const node = getRegionalLesionById(lesionId);
  if (!node) return [];

  const muscles = new Map<string, { id: string; name: string; extent?: string }>();
  for (const nerveId of node.downstreamNerveIds) {
    for (const { sourceRecord, fact } of getReverseRelations(nerveId, 'innervated_by')) {
      if (!muscles.has(sourceRecord.id)) {
        muscles.set(sourceRecord.id, {
          id: sourceRecord.id,
          name: sourceRecord.name,
          extent: fact.extent,
        });
      }
    }
  }
  return Array.from(muscles.values());
}

export function resolveRegionalLesionHighlights(lesionId: string): {
  primaryMeshBases: Set<string>;
  relatedMeshBases: Set<string>;
  xrayNerveMeshBases: Set<string>;
  hasFocus: boolean;
} {
  const primaryMeshBases = new Set<string>();
  const relatedMeshBases = new Set<string>();
  const xrayNerveMeshBases = new Set<string>();

  const node = getRegionalLesionById(lesionId);
  if (!node) {
    return { primaryMeshBases, relatedMeshBases, xrayNerveMeshBases, hasFocus: false };
  }

  for (const nid of [...node.directNerveRecordIds, ...node.downstreamNerveIds]) {
    const rec = getStructureById(nid);
    if (!rec) continue;
    for (const m of rec.meshes) {
      primaryMeshBases.add(m);
      if (rec.type === 'nerve') xrayNerveMeshBases.add(m);
    }
  }

  for (const extraId of node.extraHighlightIds ?? []) {
    const rec = getStructureById(extraId);
    if (!rec) continue;
    for (const m of rec.meshes) {
      relatedMeshBases.add(m);
    }
  }

  for (const mItem of getAffectedMusclesForRegionalLesion(lesionId)) {
    const rec = getStructureById(mItem.id);
    if (!rec) continue;
    for (const m of rec.meshes) {
      relatedMeshBases.add(m);
    }
  }

  return {
    primaryMeshBases,
    relatedMeshBases,
    xrayNerveMeshBases,
    hasFocus: primaryMeshBases.size > 0 || relatedMeshBases.size > 0,
  };
}

export function mapStructureToRegionalLesion(
  structureId: string
): { region: CuratedRegionId; lesionId: string } | null {
  const direct = getRegionalLesionById(structureId);
  if (direct) return { region: direct.region, lesionId: direct.id };

  const rec = getStructureById(structureId);
  if (!rec) return null;

  if (rec.type === 'muscle') {
    const inn = rec.facts.find((f) => f.relation === 'innervated_by');
    if (inn) {
      const targetNode = getRegionalLesionById(inn.target);
      if (targetNode) return { region: targetNode.region, lesionId: targetNode.id };
      const owner = ALL_LESION_NODES.find((n) => n.downstreamNerveIds.includes(inn.target));
      if (owner) return { region: owner.region, lesionId: owner.id };
    }
  }

  if (rec.type === 'nerve') {
    const owner = ALL_LESION_NODES.find(
      (n) => n.directNerveRecordIds.includes(rec.id) || n.downstreamNerveIds.includes(rec.id)
    );
    if (owner) return { region: owner.region, lesionId: owner.id };
  }

  return null;
}
