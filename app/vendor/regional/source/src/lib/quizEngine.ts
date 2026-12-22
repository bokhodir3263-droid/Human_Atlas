import {
  getReverseRelations,
  getStructureById,
  normalizeRecordRegion,
  STRUCTURE_RECORDS,
} from './anatomyGraph';
import type {
  AnatomyStructureRecord,
  CuratedRegionId,
  QuizCategoryFilter,
  QuizModeFilter,
  QuizQuestion,
  QuizRegionFilter,
} from '../types/anatomy';

function toCategory(type: AnatomyStructureRecord['type']): Exclude<QuizCategoryFilter, 'all'> {
  if (type === 'artery' || type === 'vein') return 'vessel';
  return type;
}

export function buildAllQuizQuestions(): QuizQuestion[] {
  const questions: QuizQuestion[] = [];

  // --- 1. FIND IT (click directly on 3D body) ---
  const addFindItNerve = (
    id: string,
    region: CuratedRegionId,
    nerveId: string,
    prompt: string,
    clinicalContext: string,
    explanation: string
  ) => {
    const supplied = getReverseRelations(nerveId, 'innervated_by');
    if (supplied.length === 0) return;
    questions.push({
      id,
      region,
      kind: 'find_it',
      category: 'muscle',
      prompt,
      clinicalContext,
      targetIds: supplied.map(({ sourceRecord }) => sourceRecord.id),
      highlightIds: [nerveId, ...supplied.map(({ sourceRecord }) => sourceRecord.id)],
      explanation,
      source: supplied[0].fact.source,
      status: 'draft',
    });
  };

  const addFindItTarget = (
    id: string,
    region: CuratedRegionId,
    targetId: string,
    prompt: string,
    clinicalContext: string,
    highlightIds: string[],
    explanation: string
  ) => {
    const rec = getStructureById(targetId);
    if (!rec) return;
    const refFact = rec.details[0] ?? rec.facts[0];
    questions.push({
      id,
      region,
      kind: 'find_it',
      category: toCategory(rec.type),
      prompt,
      clinicalContext,
      targetIds: [targetId],
      highlightIds,
      explanation,
      source: refFact?.source ?? "Gray's Anatomy, 42nd ed.",
      status: 'draft',
    });
  };

  // Upper limb Find It
  addFindItNerve(
    'find-mcn-muscle',
    'upper-limb',
    'musculocutaneous-nerve',
    'Click a muscle supplied by the musculocutaneous nerve on the 3D limb.',
    'Retraction of the conjoint tendon during anterior shoulder surgery (Latarjet) risks the musculocutaneous nerve (C5–C7).',
    'The musculocutaneous nerve supplies coracobrachialis, biceps brachii, and most of brachialis before continuing as the lateral cutaneous nerve of the forearm.'
  );

  addFindItNerve(
    'find-axillary-muscle',
    'upper-limb',
    'axillary-nerve',
    'Click a muscle supplied by the axillary nerve (C5, C6) on the 3D limb.',
    'Anterior shoulder dislocation or surgical neck fracture of the humerus threatens the axillary nerve in the quadrangular space.',
    'The axillary nerve supplies deltoid and teres minor, plus regimental badge sensation over the lateral shoulder.'
  );

  addFindItTarget(
    'find-brachialis-dual',
    'upper-limb',
    'brachialis',
    'Click the arm flexor that has dual innervation (musculocutaneous main + radial lateral).',
    'An anterior humeral shaft surgical approach splits this muscle longitudinally along its internervous plane.',
    ['brachialis', 'musculocutaneous-nerve', 'radial-nerve'],
    'Brachialis is supplied mainly by the musculocutaneous nerve (C5–C6), with its small lateral part usually supplied by the radial nerve (C7).'
  );

  addFindItNerve(
    'find-suprascapular-muscle',
    'upper-limb',
    'suprascapular-nerve',
    'Click a rotator cuff muscle supplied by the suprascapular nerve (C5, C6).',
    'A paralabral cyst at the spinoglenoid notch or entrapment at the suprascapular notch weakens these posterior cuff muscles.',
    'The suprascapular nerve passes beneath the superior transverse scapular ligament to supply supraspinatus and then winds around the spinoglenoid notch to supply infraspinatus.'
  );

  addFindItNerve(
    'find-pin-muscle',
    'upper-limb',
    'posterior-interosseous-nerve',
    'Click a posterior forearm muscle supplied by the posterior interosseous nerve (PIN).',
    'Monteggia fracture-dislocation or arcade of Frohse entrapment causes finger drop without true wrist drop (ECRL spared).',
    'The posterior interosseous nerve supplies supinator, ECRB, EDC, EDM, ECU, APL, EPB, EPL, and extensor indicis with no cutaneous sensory loss.'
  );

  // Lower limb Find It
  addFindItNerve(
    'find-femoral-muscle',
    'lower-limbs',
    'femoral-nerve',
    'Click a thigh muscle supplied by the femoral nerve (L2–L4) on the 3D lower limb.',
    'A retroperitoneal haematoma compressing the femoral nerve abolishes knee extension and the patellar reflex.',
    'The femoral nerve supplies the anterior thigh compartment (quadriceps femoris, sartorius, iliacus, and pectineus).'
  );

  addFindItNerve(
    'find-deep-fibular-muscle',
    'lower-limbs',
    'deep-fibular-nerve',
    'Click an anterior leg muscle supplied by the deep fibular nerve (L4–L5).',
    'Acute anterior leg compartment syndrome after tibial shaft fracture paralyses ankle dorsiflexion and causes 1st web-space numbness.',
    'The deep fibular nerve supplies tibialis anterior, extensor hallucis longus, and extensor digitorum longus.'
  );

  addFindItNerve(
    'find-sup-gluteal-muscle',
    'lower-limbs',
    'superior-gluteal-nerve',
    'Click a hip abductor supplied by the superior gluteal nerve (L4–S1).',
    'Weakness causes a positive Trendelenburg sign with contralateral pelvic drop during single-leg stance.',
    'The superior gluteal nerve exits above piriformis to supply gluteus medius, gluteus minimus, and tensor fasciae latae.'
  );

  // Head & neck Find It
  addFindItNerve(
    'find-cn11-scm',
    'head-neck',
    'accessory-nerve',
    'Click the neck muscle supplied by the spinal accessory nerve (CN XI).',
    'CN XI pierces this muscle before crossing the posterior triangle superficially on levator scapulae.',
    'The spinal accessory nerve (CN XI) supplies sternocleidomastoid and trapezius.'
  );

  addFindItTarget(
    'find-thyroid-gland',
    'head-neck',
    'thyroid-gland',
    'Click the endocrine gland overlying tracheal rings 2–4 whose excision risks the recurrent laryngeal nerve.',
    'Invested in pretracheal fascia so it rises on swallowing.',
    ['thyroid-gland', 'vagus-nerve', 'parathyroid-glands'],
    'The thyroid gland sits directly anterior to the trachea with the recurrent laryngeal nerve ascending in the tracheo-oesophageal groove behind it.'
  );

  // Thorax Find It
  addFindItTarget(
    'find-diaphragm',
    'thorax',
    'diaphragm',
    'Click the primary muscle of inspiration innervated by the phrenic nerves (C3–C5).',
    'Contains the T8 caval, T10 oesophageal, and T12 aortic openings.',
    ['diaphragm', 'oesophagus'],
    'The diaphragm receives all its motor supply from the left and right phrenic nerves (C3, C4, C5).'
  );

  addFindItTarget(
    'find-right-ventricle',
    'thorax',
    'right-ventricle',
    'Click the cardiac chamber forming most of the anterior surface of the heart (most injured in anterior stab wounds).',
    'Lies directly posterior to the body of the sternum.',
    ['right-ventricle', 'pulmonary-arteries'],
    'The right ventricle forms most of the sternocostal (anterior) cardiac surface, making it the chamber most frequently injured in penetrating anterior chest trauma.'
  );

  // Abdomen & pelvis Find It
  addFindItTarget(
    'find-gallbladder',
    'abdomen-pelvis',
    'gallbladder',
    'Click the biliary organ whose fundus lies at the tip of the right 9th costal cartilage (Murphy sign).',
    'Supplied by the cystic artery within Calot hepatocystic triangle.',
    ['gallbladder', 'bile-duct', 'liver'],
    'The gallbladder sits beneath segments IVb and V of the liver; its cystic duct, common hepatic duct, and inferior liver border bound Calot triangle.'
  );

  addFindItTarget(
    'find-spleen',
    'abdomen-pelvis',
    'spleen',
    'Click the solid organ deep to left ribs 9–11 most commonly injured in blunt abdominal trauma.',
    'Its hilum abuts the tail of the pancreas inside the splenorenal ligament.',
    ['spleen', 'pancreas', 'coeliac-trunk'],
    'The spleen lies in the left hypochondrium deep to ribs 9–11 and is supplied by the tortuous splenic artery from the coeliac trunk.'
  );

  // --- 2. NAME IT (anatomy lab spot test — structure marked on ghosted 3D model) ---
  const spotTargets: Array<{ id: string; extraHint?: string; explain: string }> = [
    // Upper limb
    {
      id: 'biceps-brachii',
      extraHint: 'Anterior arm — note the two proximal heads.',
      explain: 'Biceps brachii (long and short heads), supplied by the musculocutaneous nerve (C5, C6).',
    },
    {
      id: 'coracobrachialis',
      extraHint: 'Pierced directly by the musculocutaneous nerve below the coracoid process.',
      explain: 'Coracobrachialis arises from the coracoid tip with the short head of biceps and inserts on the medial mid-humerus.',
    },
    {
      id: 'musculocutaneous-nerve',
      extraHint: 'Runs deep through the anterior compartment of the arm.',
      explain: 'Musculocutaneous nerve (C5–C7) from the lateral cord; supplies coracobrachialis, biceps, and brachialis.',
    },
    {
      id: 'brachial-artery',
      extraHint: 'Main arterial trunk of the arm entering the cubital fossa medial to the biceps tendon.',
      explain: 'Brachial artery continues from the axillary artery at the lower border of teres major and bifurcates at the radial neck.',
    },
    {
      id: 'cephalic-vein',
      extraHint: 'Superficial lateral vein ascending into the deltopectoral groove.',
      explain: 'Cephalic vein pierces the clavipectoral fascia to drain into the axillary vein; key landmark for deltopectoral shoulder surgery and AV fistulae.',
    },
    {
      id: 'scaphoid',
      extraHint: 'Proximal row carpal bone forming the floor of the anatomical snuffbox.',
      explain: 'Scaphoid — most commonly fractured carpal bone; retrograde blood supply puts waist and proximal pole fractures at high risk of AVN.',
    },
    {
      id: 'axillary-nodes-level-1',
      extraHint: 'Primary sentinel lymph node basin lateral to pectoralis minor.',
      explain: 'Axillary lymph nodes — Level I (lateral, anterior/pectoral, and posterior/subscapular groups), draining into Level II central nodes.',
    },
    // Lower limb
    {
      id: 'great-saphenous-vein',
      extraHint: 'Ascends 2 cm anterior to the medial malleolus beside the saphenous nerve.',
      explain: 'Great saphenous vein — drains into the femoral vein at the saphenofemoral junction; standard conduit for bypass grafting.',
    },
    {
      id: 'sciatic-nerve',
      extraHint: 'Largest nerve in the body, emerging inferior to piriformis.',
      explain: 'Sciatic nerve (L4–S3) — divides at the apex of the popliteal fossa into tibial and common fibular nerves.',
    },
    {
      id: 'popliteal-artery',
      extraHint: 'Deepest neurovascular structure behind the knee joint; most common site of peripheral aneurysm.',
      explain: 'Popliteal artery — continuation of the femoral artery distal to the adductor hiatus.',
    },
    // Head & neck
    {
      id: 'internal-jugular-vein',
      extraHint: 'Descends inside the carotid sheath lateral to the common carotid artery.',
      explain: 'Internal jugular vein — continuation of the sigmoid sinus; primary target for ultrasound-guided central venous cannulation.',
    },
    {
      id: 'parotid-gland',
      extraHint: 'Largest salivary gland, traversed superficially by the facial nerve (CN VII).',
      explain: 'Parotid gland — pierced by CN VII, retromandibular vein, and external carotid artery (superficial to deep); secretomotor via CN IX.',
    },
    // Thorax
    {
      id: 'aortic-arch',
      extraHint: 'Begins and ends at the T4/T5 sternal angle; left recurrent laryngeal nerve hooks underneath it.',
      explain: 'Aortic arch — gives off brachiocephalic trunk, left common carotid artery, and left subclavian artery.',
    },
    {
      id: 'superior-vena-cava',
      extraHint: 'Receives the azygos vein posteriorly at T4 before entering the right atrium.',
      explain: 'Superior vena cava (SVC) — formed by union of the right and left brachiocephalic veins.',
    },
    // Abdomen & pelvis
    {
      id: 'abdominal-aorta',
      extraHint: 'Gives coeliac (T12), SMA (L1), renal (L1/L2), and IMA (L3) branches before bifurcating at L4.',
      explain: 'Abdominal aorta — >90% of abdominal aortic aneurysms are infrarenal.',
    },
    {
      id: 'pancreas',
      extraHint: 'Retroperitoneal organ across L1/L2; portal vein forms directly behind its neck.',
      explain: 'Pancreas — pancreatic head tumours compress the intrapancreatic common bile duct causing painless obstructive jaundice (Courvoisier law).',
    },
    // Brain & cranial cavity
    {
      id: 'pituitary-gland',
      extraHint: 'Sits inside the sella turcica immediately beneath the optic chiasm.',
      explain: 'Pituitary gland — macroadenomas compress the optic chiasm causing bitemporal hemianopia; resected transsphenoidally.',
    },
    {
      id: 'circle-of-willis',
      extraHint: 'Arterial anastomosis around the interpeduncular cistern connecting ICA and vertebrobasilar systems.',
      explain: 'Circle of Willis (ACA, PCA, anterior & posterior communicating arteries) — classic site of saccular berry aneurysms.',
    },
    {
      id: 'brainstem',
      extraHint: 'Midbrain, pons, and medulla — origin of cranial nerves III–XII.',
      explain: 'Brainstem — Rule of 4s: CN III–IV midbrain, CN V–VIII pons, CN IX–XII medulla.',
    },
    // Back & spine
    {
      id: 'spinal-cord-tracts',
      extraHint: 'Ascending dorsal columns/spinothalamic and descending lateral corticospinal tracts.',
      explain: 'Spinal cord white-matter tracts — hemisection causes Brown–Séquard syndrome; anterior spinal artery occlusion spares dorsal columns.',
    },
    {
      id: 'erector-spinae',
      extraHint: 'Deep paravertebral extensor column (iliocostalis, longissimus, spinalis) innervated by posterior rami.',
      explain: 'Erector spinae — primary extensor of the vertebral column.',
    },
    // Left foot
    {
      id: 'talus',
      extraHint: 'No muscles attach to it; retrograde blood supply puts neck fractures at high risk of AVN.',
      explain: 'Talus — articulates with tibia/fibula at the ankle mortise and calcaneus/navicular below.',
    },
    {
      id: 'calcaneus',
      extraHint: 'Largest tarsal bone; bears the sustentaculum tali medially and receives the Achilles tendon.',
      explain: 'Calcaneus — axial falls flatten Bohler angle and associate with lumbar burst fractures.',
    },
    // Pelvis & perineum
    {
      id: 'urinary-bladder',
      extraHint: 'Full extraperitoneal dome rises above the pubic symphysis for safe suprapubic catheterisation.',
      explain: 'Urinary bladder — detrusor contraction is parasympathetic via S2–S4 pelvic splanchnic nerves.',
    },
  ];

  for (const spot of spotTargets) {
    const rec = getStructureById(spot.id);
    if (!rec) continue;
    const refFact = rec.facts[0] ?? rec.details[0];
    questions.push({
      id: `name-${rec.id}`,
      region: normalizeRecordRegion(rec.region),
      kind: 'name_it',
      category: toCategory(rec.type),
      prompt: 'Name the highlighted structure on the 3D model (spot test).',
      clinicalContext: spot.extraHint,
      markedIds: [rec.id],
      targetIds: [rec.id],
      highlightIds: [rec.id],
      explanation: spot.explain,
      source: refFact?.source ?? "Gray's Anatomy, 42nd ed.",
      status: 'draft',
    });
  }

  // --- 3. LINK IT (relationships across all 5 regions) ---
  const addMuscleNerveLink = (
    muscleId: string,
    correctNerveId: string,
    distractorNerveIds: string[],
    explanation: string
  ) => {
    const muscle = getStructureById(muscleId);
    const nerve = getStructureById(correctNerveId);
    const rel = muscle?.facts.find(
      (f) => f.relation === 'innervated_by' && f.target === correctNerveId
    );
    if (!muscle || !nerve || !rel) return;

    const choices = [
      { id: nerve.id, label: nerve.name, correct: true },
      ...distractorNerveIds
        .map((id) => getStructureById(id))
        .filter((r): r is AnatomyStructureRecord => Boolean(r))
        .map((r) => ({ id: r.id, label: r.name, correct: false })),
    ];
    choices.sort((a, b) => a.label.localeCompare(b.label));

    questions.push({
      id: `link-${muscle.id}`,
      region: normalizeRecordRegion(muscle.region),
      kind: 'link_it',
      category: 'muscle',
      prompt: `Which nerve supplies ${muscle.name} (highlighted in 3D)?`,
      markedIds: [muscle.id],
      targetIds: [nerve.id],
      choices,
      highlightIds: [muscle.id, nerve.id],
      explanation,
      source: rel.source,
      status: 'draft',
    });
  };

  // Upper limb Link It
  addMuscleNerveLink(
    'biceps-brachii',
    'musculocutaneous-nerve',
    ['median-nerve', 'radial-nerve', 'axillary-nerve'],
    'Biceps brachii is innervated by the musculocutaneous nerve (C5, C6), which also supplies coracobrachialis and most of brachialis.'
  );
  addMuscleNerveLink(
    'deltoid',
    'axillary-nerve',
    ['suprascapular-nerve', 'radial-nerve', 'musculocutaneous-nerve'],
    'Deltoid (and teres minor) are supplied by the axillary nerve (C5, C6) from the posterior cord.'
  );
  addMuscleNerveLink(
    'flexor-carpi-ulnaris',
    'ulnar-nerve',
    ['median-nerve', 'anterior-interosseous-nerve', 'radial-nerve'],
    'Flexor carpi ulnaris (and the ulnar half of FDP) are the only forearm muscles supplied by the ulnar nerve (C7, C8, T1).'
  );
  addMuscleNerveLink(
    'abductor-pollicis-brevis',
    'median-nerve',
    ['deep-ulnar-nerve', 'posterior-interosseous-nerve', 'anterior-interosseous-nerve'],
    'Abductor pollicis brevis is supplied by the recurrent motor branch of the median nerve (thenar LOAF group) — tested by thumb palmar abduction.'
  );

  // Lower limb Link It
  addMuscleNerveLink(
    'quadriceps-femoris',
    'femoral-nerve',
    ['obturator-nerve', 'sciatic-nerve', 'superior-gluteal-nerve'],
    'Quadriceps femoris is supplied by the femoral nerve (L2–L4) and is the sole extensor of the knee joint.'
  );
  addMuscleNerveLink(
    'fibularis-longus',
    'superficial-fibular-nerve',
    ['deep-fibular-nerve', 'tibial-nerve', 'saphenous-nerve'],
    'Fibularis longus and brevis occupy the lateral compartment of the leg and are supplied by the superficial fibular nerve (L5–S1).'
  );

  // Head & neck Link It
  addMuscleNerveLink(
    'lateral-rectus',
    'abducens-nerve',
    ['oculomotor-nerve', 'trochlear-nerve', 'facial-nerve'],
    'Lateral rectus is supplied by the abducens nerve (CN VI — "LR6") which traverses the cavernous sinus beside the internal carotid artery.'
  );
  addMuscleNerveLink(
    'genioglossus',
    'hypoglossal-nerve',
    ['vagus-nerve', 'glossopharyngeal-nerve', 'trigeminal-nerve'],
    'Genioglossus is supplied by the hypoglossal nerve (CN XII); unilateral palsy causes the protruded tongue to deviate TOWARDS the lesion.'
  );

  // Custom multi-region Link It questions
  const customLinks: Array<Omit<QuizQuestion, 'kind' | 'status'>> = [
    {
      id: 'link-hamate-nerve',
      region: 'upper-limb',
      category: 'bone',
      prompt: 'Fracture of the hook of the highlighted carpal bone (hamate) directly endangers which nerve?',
      markedIds: ['hamate'],
      targetIds: ['deep-ulnar-nerve'],
      choices: [
        { id: 'anterior-interosseous-nerve', label: 'Anterior interosseous nerve', correct: false },
        { id: 'deep-ulnar-nerve', label: 'Deep branch of ulnar nerve', correct: true },
        { id: 'median-nerve', label: 'Median nerve (carpal tunnel)', correct: false },
        { id: 'superficial-radial-nerve', label: 'Superficial branch of radial nerve', correct: false },
      ],
      highlightIds: ['hamate', 'deep-ulnar-nerve', 'dorsal-interossei', 'adductor-pollicis'],
      explanation:
        'The deep motor branch of the ulnar nerve curves directly around the hook of hamate exiting Guyon canal to supply interossei, adductor pollicis, and hypothenar muscles.',
      source: "Last's Anatomy, 12th ed. (Upper limb: hand)",
    },
    {
      id: 'link-axillary-lymph',
      region: 'upper-limb',
      category: 'lymph',
      prompt: 'Efferents from Axillary lymph nodes — Level I drain next into which nodal group?',
      markedIds: ['axillary-nodes-level-1'],
      targetIds: ['axillary-nodes-level-2'],
      choices: [
        { id: 'axillary-nodes-level-2', label: 'Axillary lymph nodes — Level II (central)', correct: true },
        { id: 'cubital-supratrochlear-nodes', label: 'Cubital & supratrochlear nodes', correct: false },
        { id: 'axillary-nodes-level-3', label: 'Cervical deep nodes directly', correct: false },
        { id: 'subclavian-vein', label: 'Thoracic duct directly', correct: false },
      ],
      highlightIds: ['axillary-nodes-level-1', 'axillary-nodes-level-2', 'pectoralis-minor'],
      explanation:
        'Level I axillary nodes (lateral to pectoralis minor) drain into Level II central nodes deep to pectoralis minor, then into Level III apical nodes.',
      source: "Last's Anatomy, 12th ed. (Upper limb: axilla)",
    },
    {
      id: 'link-fibula-neck-nerve',
      region: 'lower-limbs',
      category: 'bone',
      prompt: 'Fracture of the neck of the highlighted bone (fibula) directly endangers which nerve?',
      markedIds: ['fibula'],
      targetIds: ['common-fibular-nerve'],
      choices: [
        { id: 'common-fibular-nerve', label: 'Common fibular (peroneal) nerve', correct: true },
        { id: 'tibial-nerve', label: 'Tibial nerve', correct: false },
        { id: 'saphenous-nerve', label: 'Saphenous nerve', correct: false },
        { id: 'sural-nerve', label: 'Sural nerve', correct: false },
      ],
      highlightIds: ['fibula', 'common-fibular-nerve', 'tibialis-anterior'],
      explanation:
        'The common fibular nerve winds subcutaneously around the neck of the fibula; injury causes foot drop (loss of dorsiflexion and eversion) and dorsal foot numbness.',
      source: "Gray's Anatomy, 42nd ed. (Lower limb: common fibular nerve)",
    },
    {
      id: 'link-left-ventricle-coronary',
      region: 'thorax',
      category: 'vessel',
      prompt: 'Which coronary artery primarily supplies the anterior wall of the highlighted left ventricle and anterior 2/3 of the septum?',
      markedIds: ['left-ventricle'],
      targetIds: ['left-coronary-artery'],
      choices: [
        { id: 'left-coronary-artery', label: 'Anterior interventricular (LAD) branch of LCA', correct: true },
        { id: 'right-coronary-artery', label: 'Right coronary artery (RCA)', correct: false },
        { id: 'internal-thoracic-artery', label: 'Internal thoracic artery', correct: false },
        { id: 'pulmonary-arteries', label: 'Pulmonary trunk', correct: false },
      ],
      highlightIds: ['left-ventricle', 'left-coronary-artery'],
      explanation:
        'The anterior interventricular (LAD) branch of the left coronary artery supplies the anterior left ventricle, apex, and anterior two-thirds of the interventricular septum.',
      source: "Last's Anatomy, 12th ed. (Thorax: heart)",
    },
    {
      id: 'link-hesselbach-artery',
      region: 'abdomen-pelvis',
      category: 'vessel',
      prompt: 'Direct inguinal hernias protrude MEDIAL to which highlighted vessel forming the lateral border of Hesselbach triangle?',
      markedIds: ['inferior-epigastric-artery'],
      targetIds: ['inferior-epigastric-artery'],
      choices: [
        { id: 'inferior-epigastric-artery', label: 'Inferior epigastric artery', correct: true },
        { id: 'internal-iliac-artery', label: 'Internal iliac artery', correct: false },
        { id: 'inferior-mesenteric-artery', label: 'Inferior mesenteric artery', correct: false },
        { id: 'coeliac-trunk', label: 'Coeliac trunk', correct: false },
      ],
      highlightIds: ['inferior-epigastric-artery', 'rectus-abdominis', 'external-iliac-artery'],
      explanation:
        'Hesselbach triangle is bounded by the inferior epigastric vessels laterally, lateral border of rectus abdominis medially, and inguinal ligament inferiorly. Direct hernias emerge medial to the vessels; indirect hernias lateral.',
      source: "Last's Anatomy, 12th ed. (Abdomen: inguinal canal)",
    },
    {
      id: 'link-testis-lymph',
      region: 'abdomen-pelvis',
      category: 'organ',
      prompt: 'Because the highlighted testis develops retroperitoneally at L2, where do its primary lymphatics drain?',
      markedIds: ['testis'],
      targetIds: ['inguinal-nodes'],
      choices: [
        { id: 'para-aortic', label: 'Para-aortic lymph nodes (L1/L2)', correct: true },
        { id: 'superficial-inguinal', label: 'Superficial inguinal lymph nodes', correct: false },
        { id: 'internal-iliac', label: 'Internal iliac lymph nodes', correct: false },
        { id: 'popliteal', label: 'Deep popliteal lymph nodes', correct: false },
      ],
      highlightIds: ['testis', 'abdominal-aorta', 'inguinal-nodes'],
      explanation:
        'Testicular lymphatics ascend along the gonadal vessels to the para-aortic nodes at L1/L2 (whereas the scrotal skin drains to superficial inguinal nodes).',
      source: "Last's Anatomy, 12th ed. (Abdomen & pelvis: testis)",
    },
  ];

  for (const l of customLinks) {
    questions.push({ ...l, kind: 'link_it', status: 'draft' });
  }

  // --- 4. CLINICAL (MRCS surgical deficit vignettes across ALL 5 body regions) ---
  const clinicalCases: Array<{
    id: string;
    region: CuratedRegionId;
    refStructureId: string;
    category: Exclude<QuizCategoryFilter, 'all'>;
    prompt: string;
    vignette: string;
    choices: Array<{ id: string; label: string; sublabel: string; correct: boolean }>;
    highlightIds: string[];
    explanation: string;
  }> = [
    // Upper limb
    {
      id: 'clin-mcn-latarjet',
      region: 'upper-limb',
      refStructureId: 'musculocutaneous-nerve',
      category: 'nerve',
      prompt: 'Which nerve is injured, and at what site?',
      vignette:
        'After a Latarjet anterior shoulder stabilisation, a 26-year-old rugby player has weak elbow flexion, marked loss of supination when the elbow is flexed, and numbness along the lateral forearm.',
      choices: [
        { id: 'axillary', label: 'Axillary nerve', sublabel: 'Quadrangular space', correct: false },
        { id: 'mcn', label: 'Musculocutaneous nerve', sublabel: 'Inferior to coracoid / coracobrachialis', correct: true },
        { id: 'radial', label: 'Radial nerve', sublabel: 'Spiral groove of humerus', correct: false },
        { id: 'median', label: 'Median nerve', sublabel: 'Cubital fossa', correct: false },
      ],
      highlightIds: ['musculocutaneous-nerve', 'coracobrachialis', 'biceps-brachii', 'brachialis'],
      explanation:
        'Retraction of the conjoint tendon during coracoid transfer stretches the musculocutaneous nerve where it enters coracobrachialis (~5–8 cm distal to the coracoid), weakening anterior arm flexors/supination and causing lateral antebrachial cutaneous numbness.',
    },
    {
      id: 'clin-radial-shaft',
      region: 'upper-limb',
      refStructureId: 'radial-nerve',
      category: 'nerve',
      prompt: 'Which nerve and level explain this clinical picture?',
      vignette:
        'A patient sustains a closed mid-shaft humeral fracture after a fall. On examination they have wrist drop, cannot extend their MCP joints, and have numbness in the 1st dorsal web space, but elbow extension remains strong.',
      choices: [
        { id: 'pin', label: 'Posterior interosseous nerve', sublabel: 'Arcade of Frohse', correct: false },
        { id: 'rad-axilla', label: 'Radial nerve', sublabel: 'Axilla (proximal to triceps)', correct: false },
        { id: 'rad-spiral', label: 'Radial nerve', sublabel: 'Radial (spiral) groove of mid-humerus', correct: true },
        { id: 'ulnar', label: 'Ulnar nerve', sublabel: 'Medial epicondyle', correct: false },
      ],
      highlightIds: ['radial-nerve', 'humerus', 'extensor-carpi-radialis-longus', 'extensor-digitorum'],
      explanation:
        'In a mid-shaft humeral fracture (radial groove), branches to triceps have already been given off proximally (so elbow extension is spared), while wrist/finger extensors and the superficial radial sensory branch (1st dorsal web space) are lost.',
    },
    {
      id: 'clin-pin-monteggia',
      region: 'upper-limb',
      refStructureId: 'posterior-interosseous-nerve',
      category: 'nerve',
      prompt: 'Which nerve is compressed?',
      vignette:
        'Following a Monteggia fracture-dislocation of the proximal ulna and radial head, a patient cannot extend their fingers or thumb at the MCP joints. Wrist extension is still possible (deviating radially), and skin sensation across the entire hand is completely normal.',
      choices: [
        { id: 'pin', label: 'Posterior interosseous nerve', sublabel: 'Radial neck / supinator (arcade of Frohse)', correct: true },
        { id: 'rad', label: 'Main radial nerve', sublabel: 'Mid-humeral shaft', correct: false },
        { id: 'ain', label: 'Anterior interosseous nerve', sublabel: 'Distal to pronator teres', correct: false },
        { id: 'srad', label: 'Superficial radial nerve', sublabel: 'Distal forearm', correct: false },
      ],
      highlightIds: ['posterior-interosseous-nerve', 'supinator', 'extensor-digitorum', 'extensor-pollicis-longus'],
      explanation:
        'The posterior interosseous nerve is purely motor and winds around the radial neck through supinator. Because ECRL is supplied proximally by the main radial nerve, the wrist extends with radial deviation and cutaneous sensation is completely spared.',
    },
    {
      id: 'clin-ain-supracondylar',
      region: 'upper-limb',
      refStructureId: 'anterior-interosseous-nerve',
      category: 'nerve',
      prompt: 'Which nerve injury causes this isolated motor deficit?',
      vignette:
        'A 7-year-old child presents with a displaced extension-type supracondylar humeral fracture. When asked to make an "OK" sign, the thumb IP and index DIP joints flatten instead of flexing, while fingertip sensation is intact.',
      choices: [
        { id: 'ain', label: 'Anterior interosseous nerve', sublabel: 'Pure motor branch of median nerve', correct: true },
        { id: 'ulnar', label: 'Ulnar nerve', sublabel: 'Cubital tunnel', correct: false },
        { id: 'pin', label: 'Posterior interosseous nerve', sublabel: 'Radial neck', correct: false },
        { id: 'mcn', label: 'Musculocutaneous nerve', sublabel: 'Anterior arm', correct: false },
      ],
      highlightIds: ['anterior-interosseous-nerve', 'flexor-pollicis-longus', 'flexor-digitorum-profundus', 'pronator-quadratus'],
      explanation:
        'The anterior interosseous nerve is the most commonly injured nerve in paediatric supracondylar fractures. Paralysis of FPL and the radial half of FDP prevents thumb IP and index DIP flexion ("OK" sign) without sensory loss.',
    },
    {
      id: 'clin-ltn-axilla',
      region: 'upper-limb',
      refStructureId: 'long-thoracic-nerve',
      category: 'nerve',
      prompt: 'Which nerve was injured during surgery?',
      vignette:
        'Two weeks after a Level II axillary lymph node clearance for breast carcinoma, a patient notices her medial scapular border protrudes sharply when she pushes open a heavy door, and she struggles to raise her arm above shoulder height.',
      choices: [
        { id: 'tdn', label: 'Thoracodorsal nerve', sublabel: 'Posterior axillary wall', correct: false },
        { id: 'ltn', label: 'Long thoracic nerve', sublabel: 'Superficial surface of serratus anterior', correct: true },
        { id: 'axil', label: 'Axillary nerve', sublabel: 'Quadrangular space', correct: false },
        { id: 'dsn', label: 'Dorsal scapular nerve', sublabel: 'Medial scapular border', correct: false },
      ],
      highlightIds: ['long-thoracic-nerve', 'serratus-anterior', 'scapula'],
      explanation:
        'The long thoracic nerve (C5–C7) descends superficially on serratus anterior along the medial wall of the axilla; injury paralyses serratus anterior, producing medial scapular winging and loss of overhead abduction above 90°.',
    },
    {
      id: 'clin-scaphoid-avn',
      region: 'upper-limb',
      refStructureId: 'scaphoid',
      category: 'bone',
      prompt: 'Which bone is fractured, and why is non-union/AVN common?',
      vignette:
        'A 24-year-old cyclist falls onto an outstretched hand and has focal tenderness in the anatomical snuffbox and on axial loading of the thumb.',
      choices: [
        { id: 'lunate', label: 'Lunate', sublabel: 'Compresses median nerve anteriorly', correct: false },
        { id: 'scaphoid', label: 'Scaphoid', sublabel: 'Retrograde blood supply from distal dorsal radial branches', correct: true },
        { id: 'hamate', label: 'Hook of hamate', sublabel: 'Endangers deep ulnar nerve', correct: false },
        { id: 'triquetrum', label: 'Triquetrum', sublabel: 'Dorsal cortical avulsion chip', correct: false },
      ],
      highlightIds: ['scaphoid', 'radial-artery'],
      explanation:
        'Scaphoid waist and proximal pole fractures disrupt the retrograde blood supply entering distally from dorsal carpal branches of the radial artery, leading to high rates of proximal pole avascular necrosis.',
    },
    // Lower limb clinical
    {
      id: 'clin-ant-compartment',
      region: 'lower-limbs',
      refStructureId: 'deep-fibular-nerve',
      category: 'nerve',
      prompt: 'Which nerve is compressed by rising compartment pressure?',
      vignette:
        'Six hours after intramedullary nailing of a closed tibial shaft fracture, a 31-year-old develops severe pain out of proportion on passive toe flexion and numbness strictly in the first dorsal web space, with intact foot eversion.',
      choices: [
        { id: 'dfn', label: 'Deep fibular (peroneal) nerve', sublabel: 'Anterior compartment of the leg', correct: true },
        { id: 'sfn', label: 'Superficial fibular nerve', sublabel: 'Lateral compartment of the leg', correct: false },
        { id: 'tib', label: 'Tibial nerve', sublabel: 'Deep posterior compartment', correct: false },
        { id: 'saph', label: 'Saphenous nerve', sublabel: 'Medial shin subcutaneous plane', correct: false },
      ],
      highlightIds: ['deep-fibular-nerve', 'tibialis-anterior', 'extensor-hallucis-longus', 'tibia'],
      explanation:
        'The anterior leg compartment is the most frequent site of acute compartment syndrome; ischaemia of the deep fibular nerve causes 1st web-space paraesthesia and weak dorsiflexion while sparing lateral-compartment eversion.',
    },
    {
      id: 'clin-trendelenburg',
      region: 'lower-limbs',
      refStructureId: 'superior-gluteal-nerve',
      category: 'nerve',
      prompt: 'Which nerve was injured during hip surgery?',
      vignette:
        'Following a lateral (Hardinge) approach for total hip arthroplasty with proximal splitting of gluteus medius >5 cm above the greater trochanter, the patient develops a contralateral pelvic drop when standing on the operated leg.',
      choices: [
        { id: 'sgl', label: 'Superior gluteal nerve', sublabel: 'Exits above piriformis (L4–S1)', correct: true },
        { id: 'sci', label: 'Sciatic nerve', sublabel: 'Exits below piriformis (L4–S3)', correct: false },
        { id: 'fem', label: 'Femoral nerve', sublabel: 'Femoral triangle (L2–L4)', correct: false },
        { id: 'obt', label: 'Obturator nerve', sublabel: 'Obturator canal (L2–L4)', correct: false },
      ],
      highlightIds: ['superior-gluteal-nerve', 'gluteus-medius', 'gluteus-minimus'],
      explanation:
        'The superior gluteal nerve supplies gluteus medius, gluteus minimus, and TFL; splitting gluteus medius >5 cm above the greater trochanter threatens it, producing a Trendelenburg gait.',
    },
    // Head & neck clinical
    {
      id: 'clin-pterion-mma',
      region: 'head-neck',
      refStructureId: 'middle-meningeal-artery',
      category: 'vessel',
      prompt: 'Which vessel is most likely torn?',
      vignette:
        'A 22-year-old is struck on the side of the head at the pterion by a cricket ball, briefly loses consciousness, recovers for 45 minutes ("lucid interval"), then rapidly deteriorates with an ipsilateral fixed dilated pupil and a biconvex lens-shaped bleed on CT.',
      choices: [
        { id: 'mma', label: 'Middle meningeal artery', sublabel: 'Anterior division deep to pterion', correct: true },
        { id: 'mca', label: 'Middle cerebral artery', sublabel: 'Sylvian fissure', correct: false },
        { id: 'bridging', label: 'Cortical bridging veins', sublabel: 'Crescentic subdural space', correct: false },
        { id: 'ica', label: 'Internal carotid artery', sublabel: 'Cavernous sinus', correct: false },
      ],
      highlightIds: ['middle-meningeal-artery', 'temporal-bone', 'sphenoid-bone'],
      explanation:
        'The anterior branch of the middle meningeal artery grooves the inner table of the skull directly beneath the pterion; tearing produces an arterial extradural haematoma whose mass effect causes uncal herniation (CN III compression).',
    },
    {
      id: 'clin-cn11-biopsy',
      region: 'head-neck',
      refStructureId: 'accessory-nerve',
      category: 'nerve',
      prompt: 'Which nerve was damaged during the procedure?',
      vignette:
        'Following excision biopsy of an enlarged lymph node in the posterior triangle of the neck, a patient develops a drooping shoulder and difficulty abducting the arm above 90° with lateral winging of the scapula.',
      choices: [
        { id: 'cn11', label: 'Spinal accessory nerve (CN XI)', sublabel: 'Superficial on levator scapulae', correct: true },
        { id: 'cn10', label: 'Vagus nerve (CN X)', sublabel: 'Posterior carotid sheath', correct: false },
        { id: 'cn12', label: 'Hypoglossal nerve (CN XII)', sublabel: 'Superior to hyoid', correct: false },
        { id: 'cn7', label: 'Facial nerve (CN VII)', sublabel: 'Parotid gland', correct: false },
      ],
      highlightIds: ['accessory-nerve', 'sternocleidomastoid'],
      explanation:
        'The spinal accessory nerve runs superficially beneath the investing fascia across the floor of the posterior triangle; injury paralyses trapezius.',
    },
    {
      id: 'clin-thyroid-rln',
      region: 'head-neck',
      refStructureId: 'vagus-nerve',
      category: 'nerve',
      prompt: 'Which nerve injury explains acute stridor after total thyroidectomy?',
      vignette:
        'Immediately following extubation after total thyroidectomy for a retrosternal goitre, a patient develops severe inspiratory stridor and both vocal folds are fixed in a paramedian adducted position on fibreoptic laryngoscopy.',
      choices: [
        { id: 'rln', label: 'Bilateral recurrent laryngeal nerves (CN X)', sublabel: 'Paralysis of posterior cricoarytenoids', correct: true },
        { id: 'eln', label: 'External laryngeal nerves', sublabel: 'Paralysis of cricothyroid', correct: false },
        { id: 'cn12', label: 'Hypoglossal nerves (CN XII)', sublabel: 'Tongue protrusion weakness', correct: false },
        { id: 'symp', label: 'Cervical sympathetic trunk', sublabel: 'Horner syndrome', correct: false },
      ],
      highlightIds: ['vagus-nerve', 'posterior-cricoarytenoid', 'thyroid-gland'],
      explanation:
        'Posterior cricoarytenoid (supplied by the recurrent laryngeal branch of CN X) is the SOLE abductor of the vocal folds; bilateral RLN injury leaves both cords adducted and threatens the airway.',
    },
    // Thorax clinical
    {
      id: 'clin-chest-drain-van',
      region: 'thorax',
      refStructureId: 'intercostal-nerves',
      category: 'nerve',
      prompt: 'Where should a chest drain be inserted in the 5th intercostal space to avoid the neurovascular bundle?',
      vignette:
        'You are inserting an intercostal chest drain in the "safe triangle" for a large traumatic haemopneumothorax.',
      choices: [
        { id: 'above-rib', label: 'Immediately ABOVE the upper border of the lower rib', sublabel: 'Avoids subcostal VAN (Vein, Artery, Nerve)', correct: true },
        { id: 'below-rib', label: 'Immediately BELOW the lower border of the upper rib', sublabel: 'Subcostal groove', correct: false },
        { id: 'parasternal', label: '1 cm lateral to the sternal edge', sublabel: 'Endangers internal thoracic artery', correct: false },
        { id: 'post-scap', label: 'Through the posterior subscapular triangle', sublabel: 'Endangers long thoracic nerve', correct: false },
      ],
      highlightIds: ['intercostal-nerves', 'intercostal-muscles', 'sternum'],
      explanation:
        'The intercostal Vein, Artery, and Nerve (VAN, top to bottom) sit in the subcostal groove along the inferior margin of each rib, so drains are always passed directly over the superior border of the lower rib.',
    },
    {
      id: 'clin-aortic-rln',
      region: 'thorax',
      refStructureId: 'aortic-arch',
      category: 'vessel',
      prompt: 'Compression of which nerve beneath the aortic arch causes hoarseness in a left apical/hilar lung tumour?',
      vignette:
        'A 64-year-old smoker presents with a 6-week history of progressive hoarseness and a weak "bovine" cough; CT chest shows a mass in the aortopulmonary window.',
      choices: [
        { id: 'left-rln', label: 'Left recurrent laryngeal nerve (from CN X)', sublabel: 'Hooks around the aortic arch at ligamentum arteriosum', correct: true },
        { id: 'right-rln', label: 'Right recurrent laryngeal nerve', sublabel: 'Hooks around right subclavian artery in root of neck', correct: false },
        { id: 'phrenic', label: 'Left phrenic nerve', sublabel: 'Causes elevated hemidiaphragm, not hoarseness', correct: false },
        { id: 'symp', label: 'Thoracic sympathetic chain', sublabel: 'Causes Horner syndrome', correct: false },
      ],
      highlightIds: ['aortic-arch', 'vagus-nerve', 'left-lung'],
      explanation:
        'The left recurrent laryngeal nerve branches from the left vagus in the thorax and hooks under the aortic arch at the ligamentum arteriosum before ascending in the tracheo-oesophageal groove.',
    },
    // Abdomen & pelvis clinical
    {
      id: 'clin-post-duodenal-ulcer',
      region: 'abdomen-pelvis',
      refStructureId: 'coeliac-trunk',
      category: 'vessel',
      prompt: 'Erosion of a posterior first-part duodenal ulcer causes massive upper GI haemorrhage from which artery?',
      vignette:
        'A 58-year-old with chronic NSAID use presents with melaena and hypovolaemic shock; urgent OGD reveals a spurting arterial ulcer on the posterior wall of D1.',
      choices: [
        { id: 'gda', label: 'Gastroduodenal artery (from coeliac / common hepatic)', sublabel: 'Descends directly behind D1', correct: true },
        { id: 'sma', label: 'Superior mesenteric artery', sublabel: 'Crosses anterior to D3', correct: false },
        { id: 'ima', label: 'Inferior mesenteric artery', sublabel: 'Arises at L3 for hindgut', correct: false },
        { id: 'left-gastric', label: 'Left gastric artery', sublabel: 'Lesser curvature of stomach', correct: false },
      ],
      highlightIds: ['coeliac-trunk', 'duodenum', 'pancreas'],
      explanation:
        'The gastroduodenal artery (branch of the common hepatic artery) runs directly posterior to the 1st part of the duodenum; posterior D1 ulcers erode into it whereas anterior D1 ulcers perforate freely into the peritoneum.',
    },
    {
      id: 'clin-lichtenstein-nerve',
      region: 'abdomen-pelvis',
      refStructureId: 'ilioinguinal-nerve',
      category: 'nerve',
      prompt: 'Which nerve was most likely entrapped during mesh fixation?',
      vignette:
        'Three months after an open Lichtenstein inguinal hernia repair, a 45-year-old man reports persistent burning pain and numbness radiating to the anterior scrotum and upper medial thigh.',
      choices: [
        { id: 'ilioing', label: 'Ilioinguinal nerve (L1)', sublabel: 'Anterior surface of spermatic cord exiting superficial ring', correct: true },
        { id: 'pudendal', label: 'Pudendal nerve (S2–S4)', sublabel: 'Alcock canal at ischial spine', correct: false },
        { id: 'obturator', label: 'Obturator nerve (L2–L4)', sublabel: 'Obturator canal', correct: false },
        { id: 'femoral', label: 'Femoral nerve (L2–L4)', sublabel: 'Lateral to femoral artery', correct: false },
      ],
      highlightIds: ['ilioinguinal-nerve', 'external-oblique', 'internal-oblique'],
      explanation:
        'The ilioinguinal nerve (L1) runs along the anterior aspect of the spermatic cord through the superficial inguinal ring and is the most frequently injured nerve in open inguinal hernia repair.',
    },
    {
      id: 'clin-cauda-equina',
      region: 'back-spine',
      refStructureId: 'cauda-equina',
      category: 'nerve',
      prompt: 'What is the anatomical diagnosis requiring emergency surgical decompression?',
      vignette:
        'A 49-year-old with severe low back pain develops acute bilateral sciatica, numbness around the perineum/buttocks when wiping, and painless urinary retention with a 900 mL post-void residual.',
      choices: [
        { id: 'cauda', label: 'Cauda equina compression (L2–S5 nerve roots)', sublabel: 'Central L4/L5 or L5/S1 disc prolapse below conus (L1/L2)', correct: true },
        { id: 'iliohypo', label: 'Iliohypogastric nerve entrapment', sublabel: 'TAP plane (L1)', correct: false },
        { id: 'genfem', label: 'Genitofemoral neuropathy', sublabel: 'Psoas surface (L1–L2)', correct: false },
        { id: 'lfcn', label: 'Meralgia paraesthetica', sublabel: 'Inguinal ligament (L2–L3)', correct: false },
      ],
      highlightIds: ['cauda-equina', 'lumbar-vertebrae', 'urinary-bladder', 'pudendal-nerve'],
      explanation:
        'Central lumbar disc prolapse below the conus medullaris (L1/L2) compresses the cauda equina roots, producing saddle anaesthesia (S2–S4), painless urinary retention, and reduced anal tone — a true neurosurgical emergency.',
    },
    {
      id: 'clin-brown-sequard',
      region: 'back-spine',
      refStructureId: 'spinal-cord-tracts',
      category: 'nerve',
      prompt: 'Which spinal cord lesion explains ipsilateral motor/vibration loss and contralateral pain/temperature loss?',
      vignette:
        'A 28-year-old sustains a knife wound to the mid-thoracic back. Below T6 he has right-sided spastic leg weakness and loss of vibration/proprioception, with loss of pinprick and temperature sensation on the LEFT leg.',
      choices: [
        { id: 'bs', label: 'Right hemisection of the spinal cord (Brown–Séquard)', sublabel: 'Ipsilateral CST & dorsal columns + contralateral spinothalamic', correct: true },
        { id: 'asa', label: 'Anterior spinal artery occlusion', sublabel: 'Bilateral motor & pain/temp loss; dorsal columns spared', correct: false },
        { id: 'central', label: 'Central cord syndrome', sublabel: 'Upper limb worse than lower limb', correct: false },
        { id: 'cauda', label: 'Cauda equina syndrome', sublabel: 'LMN weakness & saddle anaesthesia', correct: false },
      ],
      highlightIds: ['spinal-cord-tracts', 'thoracic-vertebrae'],
      explanation:
        'Lateral corticospinal and dorsal column fibres decussate in the medulla (so cord hemisection affects them IPSILATERALLY), whereas spinothalamic fibres decussate within 1–2 cord segments (affecting pain/temp CONTRALATERALLY).',
    },
    {
      id: 'clin-pcom-cn3',
      region: 'brain',
      refStructureId: 'circle-of-willis',
      category: 'vessel',
      prompt: 'Rupture or expansion of an aneurysm at which vessel classically causes a painful CN III palsy with a fixed dilated pupil?',
      vignette:
        'A 52-year-old develops sudden severe retro-orbital headache, complete right ptosis, a "down and out" right eye, and a fixed 7 mm pupil.',
      choices: [
        { id: 'pcom', label: 'Posterior communicating artery (Circle of Willis)', sublabel: 'Compresses superficial parasympathetic fibres of CN III', correct: true },
        { id: 'acom', label: 'Anterior communicating artery', sublabel: 'Compresses optic chiasm (visual field defect)', correct: false },
        { id: 'mca', label: 'Middle cerebral artery bifurcation', sublabel: 'Contralateral face/arm weakness & aphasia', correct: false },
        { id: 'pica', label: 'Posterior inferior cerebellar artery', sublabel: 'Lateral medullary (Wallenberg) syndrome', correct: false },
      ],
      highlightIds: ['circle-of-willis', 'oculomotor-nerve'],
      explanation:
        'A posterior communicating artery aneurysm sits directly adjacent to CN III, compressing the superficial parasympathetic pupillomotor fibres first to cause a surgical (pupil-involving) third nerve palsy.',
    },
    {
      id: 'clin-pudendal-block',
      region: 'pelvis-perineum',
      refStructureId: 'pudendal-nerve',
      category: 'nerve',
      prompt: 'Which bony landmark is palpated transvaginally to infiltrate local anaesthetic around the pudendal nerve (S2–S4)?',
      vignette:
        'A pudendal nerve block is performed for obstetric perineal analgesia prior to an instrumental delivery.',
      choices: [
        { id: 'ischial-spine', label: 'Ischial spine (sacrospinous ligament)', sublabel: 'Pudendal nerve hooks around spine into Alcock canal', correct: true },
        { id: 'pubic-tubercle', label: 'Pubic tubercle', sublabel: 'Medial attachment of inguinal ligament', correct: false },
        { id: 'asis', label: 'Anterior superior iliac spine (ASIS)', sublabel: 'Landmark for LFCN', correct: false },
        { id: 'greater-troch', label: 'Greater trochanter', sublabel: 'Gluteus medius insertion', correct: false },
      ],
      highlightIds: ['pudendal-nerve', 'levator-ani', 'hip-bone-pelvis'],
      explanation:
        'The pudendal nerve exits the greater sciatic foramen below piriformis, hooks immediately posterior to the ischial spine and sacrospinous ligament, and enters Alcock canal to supply the perineum and external anal sphincter.',
    },
    {
      id: 'clin-jones-fifth-mt',
      region: 'left-foot',
      refStructureId: 'metatarsals-foot-arch',
      category: 'bone',
      prompt: 'Forced inversion of the ankle avulses the tuberosity at the base of the 5th metatarsal via which tendon?',
      vignette:
        'A footballer rolls his ankle sharply into inversion and has pinpoint tenderness over the proximal lateral border of the midfoot.',
      choices: [
        { id: 'fib-brevis', label: 'Fibularis (peroneus) brevis', sublabel: 'Inserts directly into 5th metatarsal base tuberosity', correct: true },
        { id: 'tib-post', label: 'Tibialis posterior', sublabel: 'Inserts into navicular tuberosity medially', correct: false },
        { id: 'tib-ant', label: 'Tibialis anterior', sublabel: 'Inserts into medial cuneiform & 1st MT base', correct: false },
        { id: 'fhl', label: 'Flexor hallucis longus', sublabel: 'Inserts into distal phalanx of great toe', correct: false },
      ],
      highlightIds: ['metatarsals-foot-arch', 'fibularis-brevis'],
      explanation:
        'Fibularis brevis inserts on the styloid process (tuberosity) of the 5th metatarsal base — sudden inversion causes a pseudo-Jones avulsion fracture (distinct from a true watershed Jones fracture 1.5 cm distal).',
    },
  ];

  for (const c of clinicalCases) {
    const rec = getStructureById(c.refStructureId);
    const refFact = rec?.details[0] ?? rec?.facts[0];
    if (!rec) continue;
    questions.push({
      id: c.id,
      region: c.region,
      kind: 'clinical',
      category: c.category,
      prompt: c.prompt,
      clinicalContext: c.vignette,
      targetIds: [c.refStructureId],
      choices: c.choices,
      highlightIds: c.highlightIds,
      explanation: c.explanation,
      source: refFact?.source ?? "Last's Anatomy, 12th ed.",
      status: 'draft',
    });
  }

  // Tag sub-regions automatically so filtering Left hand, Left foot, Brain, Pelvis & perineum, or Back & spine returns every relevant question
  const handIds = new Set(['scaphoid', 'hamate', 'abductor-pollicis-brevis', 'deep-ulnar-nerve']);
  const footIds = new Set(['talus', 'calcaneus', 'navicular-bone', 'metatarsals-foot-arch', 'dorsalis-pedis-artery']);
  const pelvisIds = new Set(['pudendal-nerve', 'levator-ani', 'urinary-bladder', 'prostate', 'testis', 'internal-iliac-artery', 'hip-bone-pelvis']);
  const brainIds = new Set(['pituitary-gland', 'circle-of-willis', 'dural-venous-sinuses', 'brainstem', 'ventricular-system', 'middle-meningeal-artery', 'middle-cerebral-artery', 'optic-nerve', 'oculomotor-nerve', 'cavernous-sinus']);
  const spineIds = new Set(['cauda-equina', 'spinal-cord-tracts', 'lumbar-vertebrae', 'cervical-vertebrae', 'thoracic-vertebrae', 'erector-spinae']);

  for (const q of questions) {
    const subs = new Set<CuratedRegionId>(q.subregions ?? []);
    const allIds = [...q.targetIds, ...(q.markedIds ?? []), ...q.highlightIds];
    if (allIds.some((id) => handIds.has(id))) subs.add('left-hand');
    if (allIds.some((id) => footIds.has(id))) subs.add('left-foot');
    if (allIds.some((id) => pelvisIds.has(id))) subs.add('pelvis-perineum');
    if (allIds.some((id) => brainIds.has(id))) {
      subs.add('brain');
      subs.add('head-neck');
    }
    if (allIds.some((id) => spineIds.has(id))) subs.add('back-spine');
    if (q.region === 'left-foot') subs.add('lower-limbs');
    if (q.region === 'pelvis-perineum') subs.add('abdomen-pelvis');
    if (q.region === 'back-spine' && allIds.includes('cauda-equina')) subs.add('abdomen-pelvis');
    if (subs.size > 0) q.subregions = Array.from(subs);
  }

  return questions;
}

export function filterQuizQuestions(
  all: QuizQuestion[],
  regionFilter: QuizRegionFilter,
  modeFilter: QuizModeFilter,
  categoryFilter: QuizCategoryFilter
): QuizQuestion[] {
  return all.filter((q) => {
    if (
      regionFilter !== 'all' &&
      q.region !== regionFilter &&
      !(q.subregions && q.subregions.includes(regionFilter))
    ) {
      return false;
    }
    if (modeFilter !== 'all' && q.kind !== modeFilter) return false;
    if (categoryFilter !== 'all' && q.category !== categoryFilter) return false;
    return true;
  });
}

/**
 * Checks whether a user's typed answer in "Name it" matches any target structure's
 * English name, Latin name, or common synonym/abbreviation.
 */
export function matchSpotTestAnswer(input: string, targetIds: string[]): boolean {
  const norm = input.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!norm) return false;

  for (const id of targetIds) {
    const rec = getStructureById(id);
    if (!rec) continue;
    const candidates = [rec.name, rec.latinName ?? '', ...(rec.synonyms ?? [])]
      .map((s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())
      .filter(Boolean);
    if (candidates.some((c) => c === norm || (norm.length >= 4 && c.includes(norm)))) {
      return true;
    }
  }
  return false;
}

export function getNameSuggestions(query: string): AnatomyStructureRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return STRUCTURE_RECORDS.filter((r) =>
    [r.name, r.latinName ?? '', ...(r.synonyms ?? [])].join(' ').toLowerCase().includes(q)
  ).slice(0, 6);
}
