import React, { useMemo } from 'react';
import { BookOpen, ChevronDown, Info } from 'lucide-react';
import {
  getAffectedMusclesForRegionalLesion,
  getLesionNodesForRegion,
  getNerveMapRegionMeta,
  getRegionalLesionById,
  NERVE_MAP_REGIONS,
  type RegionalLesionNode,
} from '../data/regionalNerveMaps';
import { CURATED_REGIONS, type CuratedRegionId } from '../types/anatomy';

interface NerveMapPanelProps {
  region: CuratedRegionId;
  selectedLesionId: string;
  onChangeRegion: (region: CuratedRegionId) => void;
  onSelectLesion: (lesionId: string) => void;
  onInspectStructure: (structureId: string) => void;
}

interface Hotspot {
  id: string;
  x: number;
  y: number;
  lbl: string;
  lx: number;
  ly: number;
}

function renderHotspots(
  points: Hotspot[],
  activeId: string,
  onSelectLesion: (id: string) => void
) {
  const activePt = points.find((p) => p.id === activeId);
  return (
    <>
      {points.map((pt) => {
        const isSelected = activeId === pt.id;
        return (
          <g
            key={pt.id}
            onClick={() => onSelectLesion(pt.id)}
            className="cursor-pointer group"
            role="button"
            tabIndex={0}
            aria-label={`Simulate lesion at ${pt.lbl}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectLesion(pt.id);
              }
            }}
          >
            <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={isSelected ? 7.5 : 4.8}
              fill={isSelected ? '#C53644' : '#FBF9F4'}
              stroke={isSelected ? '#7A1621' : '#9C5E05'}
              strokeWidth={isSelected ? 2 : 1.6}
            />
            <text
              x={pt.lx}
              y={pt.ly}
              fontSize="12"
              fontWeight={isSelected ? '700' : '500'}
              fill={isSelected ? '#9C5E05' : '#1E1C18'}
            >
              {pt.lbl}
            </text>
          </g>
        );
      })}
      {activePt && (
        <g stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" pointerEvents="none">
          <line x1={activePt.x - 3} y1={activePt.y - 3} x2={activePt.x + 3} y2={activePt.y + 3} />
          <line x1={activePt.x + 3} y1={activePt.y - 3} x2={activePt.x - 3} y2={activePt.y + 3} />
        </g>
      )}
    </>
  );
}

const RegionSvgDiagram: React.FC<{
  region: CuratedRegionId;
  activeNode: RegionalLesionNode;
  onSelectLesion: (id: string) => void;
}> = ({ region, activeNode, onSelectLesion }) => {
  const activeSegs = useMemo(() => new Set(activeNode.activeSegments), [activeNode]);
  const segStroke = (key: string) => (activeSegs.has(key) ? '#C98508' : '#C8C0B0');
  const segWidth = (key: string) => (activeSegs.has(key) ? 3.2 : 1.7);

  if (region === 'upper-limb') {
    const hotspots: Hotspot[] = [
      { id: 'superior-trunk', x: 118, y: 60, lbl: 'Superior', lx: 95, ly: 50 },
      { id: 'inferior-trunk', x: 118, y: 200, lbl: 'Inferior', lx: 96, ly: 222 },
      { id: 'suprascapular-nerve', x: 158, y: 30, lbl: 'Suprascap.', lx: 180, ly: 34 },
      { id: 'long-thoracic-nerve', x: 84, y: 175, lbl: 'Long thor.', lx: 46, ly: 162 },
      { id: 'lateral-cord', x: 238, y: 74, lbl: 'Lateral', lx: 222, ly: 63 },
      { id: 'posterior-cord', x: 238, y: 132, lbl: 'Posterior', lx: 218, ly: 120 },
      { id: 'medial-cord', x: 238, y: 196, lbl: 'Medial', lx: 222, ly: 216 },
      { id: 'musculocutaneous-nerve', x: 325, y: 50, lbl: 'Musculocut.', lx: 337, ly: 54 },
      { id: 'axillary-nerve', x: 325, y: 94, lbl: 'Axillary', lx: 337, ly: 98 },
      { id: 'radial-nerve', x: 325, y: 132, lbl: 'Radial', lx: 337, ly: 131 },
      { id: 'posterior-interosseous-nerve', x: 382, y: 146, lbl: 'PIN', lx: 394, ly: 150 },
      { id: 'median-nerve', x: 325, y: 176, lbl: 'Median', lx: 337, ly: 175 },
      { id: 'anterior-interosseous-nerve', x: 382, y: 190, lbl: 'AIN', lx: 394, ly: 194 },
      { id: 'ulnar-nerve', x: 325, y: 222, lbl: 'Ulnar', lx: 337, ly: 226 },
    ];

    return (
      <svg
        viewBox="0 0 468 250"
        className="w-full min-w-[390px] h-auto select-none"
        role="img"
        aria-label="Interactive brachial plexus diagram from C5-T1 roots to terminal branches"
      >
        <g fontSize="12" fill="#5D574C" fontWeight="500">
          <text x="12" y="16">Roots</text>
          <text x="94" y="16">Trunks</text>
          <text x="168" y="16">Divisions</text>
          <text x="224" y="16">Cords</text>
          <text x="318" y="16">Branches</text>
        </g>
        <g stroke="#E3DCCE" strokeWidth="1" strokeDasharray="2 3">
          <line x1="78" y1="22" x2="78" y2="238" />
          <line x1="154" y1="22" x2="154" y2="238" />
          <line x1="216" y1="22" x2="216" y2="238" />
          <line x1="298" y1="22" x2="298" y2="238" />
        </g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 38 44 L 96 60" stroke={segStroke('r-c5')} strokeWidth={segWidth('r-c5')} />
          <path d="M 38 76 L 96 60" stroke={segStroke('r-c6')} strokeWidth={segWidth('r-c6')} />
          <path d="M 38 130 L 146 130" stroke={segStroke('r-c7')} strokeWidth={segWidth('r-c7')} />
          <path d="M 38 184 L 96 200" stroke={segStroke('r-c8')} strokeWidth={segWidth('r-c8')} />
          <path d="M 38 216 L 96 200" stroke={segStroke('r-t1')} strokeWidth={segWidth('r-t1')} />
          <path
            d="M 52 50 L 72 175 L 92 175 M 52 72 L 72 175 M 52 130 L 72 175"
            stroke={segStroke('b-ltn')}
            strokeWidth={activeSegs.has('b-ltn') ? 2.6 : 1.2}
            strokeDasharray="3 2"
          />
          <path d="M 96 60 L 146 60" stroke={segStroke('t-sup')} strokeWidth={segWidth('t-sup')} />
          <path d="M 96 130 L 146 130" stroke={segStroke('t-mid')} strokeWidth={segWidth('t-mid')} />
          <path d="M 96 200 L 146 200" stroke={segStroke('t-inf')} strokeWidth={segWidth('t-inf')} />
          <path d="M 122 60 L 144 30 L 176 30" stroke={segStroke('b-suprascap')} strokeWidth={activeSegs.has('b-suprascap') ? 2.8 : 1.3} />
          <path d="M 146 60 L 218 74" stroke={segStroke('d-sup-ant')} strokeWidth={segWidth('d-sup-ant')} />
          <path d="M 146 130 L 218 74" stroke={segStroke('d-mid-ant')} strokeWidth={segWidth('d-mid-ant')} />
          <path d="M 146 60 L 218 132" stroke={segStroke('d-sup-post')} strokeWidth={segWidth('d-sup-post')} />
          <path d="M 146 130 L 218 132" stroke={segStroke('d-mid-post')} strokeWidth={segWidth('d-mid-post')} />
          <path d="M 146 200 L 218 132" stroke={segStroke('d-inf-post')} strokeWidth={segWidth('d-inf-post')} />
          <path d="M 146 200 L 218 196" stroke={segStroke('d-inf-ant')} strokeWidth={segWidth('d-inf-ant')} />
          <path d="M 218 74 L 270 74" stroke={segStroke('c-lat')} strokeWidth={segWidth('c-lat')} />
          <path d="M 218 132 L 270 132" stroke={segStroke('c-post')} strokeWidth={segWidth('c-post')} />
          <path d="M 218 196 L 270 196" stroke={segStroke('c-med')} strokeWidth={segWidth('c-med')} />
          <path d="M 270 74 L 325 50" stroke={segStroke('b-mcn')} strokeWidth={segWidth('b-mcn')} />
          <path d="M 270 132 L 325 94" stroke={segStroke('b-axil')} strokeWidth={segWidth('b-axil')} />
          <path d="M 270 132 L 325 132" stroke={segStroke('b-rad')} strokeWidth={segWidth('b-rad')} />
          <path d="M 325 132 L 382 146" stroke={segStroke('b-pin')} strokeWidth={activeSegs.has('b-pin') ? 2.8 : 1.4} />
          <path d="M 270 74 L 308 176 L 325 176" stroke={segStroke('b-med-lat')} strokeWidth={segWidth('b-med-lat')} />
          <path d="M 270 196 L 308 176 L 325 176" stroke={segStroke('b-med-med')} strokeWidth={segWidth('b-med-med')} />
          <path d="M 325 176 L 382 190" stroke={segStroke('b-ain')} strokeWidth={activeSegs.has('b-ain') ? 2.8 : 1.4} />
          <path d="M 270 196 L 325 222" stroke={segStroke('b-uln')} strokeWidth={segWidth('b-uln')} />
        </g>
        <g fontSize="12" fontFamily="ui-monospace, SFMono-Regular, monospace" fontWeight="600">
          {[
            ['C5', 48, 'r-c5'],
            ['C6', 80, 'r-c6'],
            ['C7', 134, 'r-c7'],
            ['C8', 188, 'r-c8'],
            ['T1', 220, 'r-t1'],
          ].map(([lbl, y, key]) => (
            <text
              key={lbl as string}
              x="12"
              y={y as number}
              fill={activeSegs.has(key as string) ? '#9C5E05' : '#5D574C'}
            >
              {lbl}
            </text>
          ))}
        </g>
        {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
      </svg>
    );
  }

  if (region === 'lower-limbs') {
    const hotspots: Hotspot[] = [
      { id: 'lateral-femoral-cutaneous-nerve', x: 184, y: 36, lbl: 'LFCN', lx: 196, ly: 40 },
      { id: 'femoral-nerve', x: 184, y: 68, lbl: 'Femoral', lx: 196, ly: 66 },
      { id: 'saphenous-nerve', x: 314, y: 68, lbl: 'Saphenous', lx: 326, ly: 72 },
      { id: 'obturator-nerve', x: 184, y: 102, lbl: 'Obturator', lx: 196, ly: 106 },
      { id: 'superior-gluteal-nerve', x: 184, y: 138, lbl: 'Sup. gluteal', lx: 196, ly: 142 },
      { id: 'sciatic-nerve', x: 184, y: 188, lbl: 'Sciatic', lx: 158, ly: 175 },
      { id: 'tibial-nerve', x: 314, y: 162, lbl: 'Tibial', lx: 326, ly: 166 },
      { id: 'common-fibular-nerve', x: 266, y: 212, lbl: 'Common fib.', lx: 224, ly: 232 },
      { id: 'deep-fibular-nerve', x: 356, y: 198, lbl: 'Deep fib.', lx: 368, ly: 202 },
      { id: 'superficial-fibular-nerve', x: 356, y: 228, lbl: 'Sup. fib.', lx: 368, ly: 232 },
    ];

    return (
      <svg
        viewBox="0 0 468 250"
        className="w-full min-w-[390px] h-auto select-none"
        role="img"
        aria-label="Interactive lumbosacral plexus diagram from L2-S3 roots to terminal branches"
      >
        <g fontSize="12" fill="#5D574C" fontWeight="500">
          <text x="12" y="16">Roots</text>
          <text x="148" y="16">Major trunks</text>
          <text x="304" y="16">Distal branches</text>
        </g>
        <g stroke="#E3DCCE" strokeWidth="1" strokeDasharray="2 3">
          <line x1="72" y1="22" x2="72" y2="240" />
          <line x1="252" y1="22" x2="252" y2="240" />
        </g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Lumbar roots L2-L4 -> LFCN, Femoral, Obturator */}
          <path d="M 38 42 L 184 36" stroke={segStroke('b-lfcn')} strokeWidth={segWidth('b-lfcn')} />
          <path d="M 38 72 L 184 36" stroke={segStroke('b-lfcn')} strokeWidth={activeSegs.has('b-lfcn') ? 2.8 : 1.3} />
          <path d="M 38 42 L 122 68 L 184 68" stroke={segStroke('b-fem')} strokeWidth={segWidth('b-fem')} />
          <path d="M 38 72 L 122 68" stroke={segStroke('b-fem')} strokeWidth={segWidth('b-fem')} />
          <path d="M 38 106 L 122 68" stroke={segStroke('b-fem')} strokeWidth={segWidth('b-fem')} />
          <path d="M 184 68 L 314 68" stroke={segStroke('b-saph')} strokeWidth={segWidth('b-saph')} />
          <path d="M 38 42 L 116 102 L 184 102 M 38 72 L 116 102 M 38 106 L 116 102" stroke={segStroke('b-obt')} strokeWidth={segWidth('b-obt')} />
          {/* Sacral roots L4-S3 -> Sup gluteal & Sciatic */}
          <path d="M 38 106 L 124 138 L 184 138 M 38 140 L 124 138 M 38 172 L 124 138" stroke={segStroke('b-sgl')} strokeWidth={segWidth('b-sgl')} />
          <path d="M 38 106 L 124 188 L 184 188 M 38 140 L 124 188 M 38 172 L 124 188 M 38 202 L 124 188 M 38 232 L 124 188" stroke={segStroke('t-sci')} strokeWidth={segWidth('t-sci')} />
          {/* Sciatic splits -> Tibial & Common Fibular -> Deep / Superficial Fibular */}
          <path d="M 184 188 L 314 162" stroke={segStroke('b-tib')} strokeWidth={segWidth('b-tib')} />
          <path d="M 184 188 L 266 212" stroke={segStroke('b-cfn')} strokeWidth={segWidth('b-cfn')} />
          <path d="M 266 212 L 356 198" stroke={segStroke('b-dfn')} strokeWidth={segWidth('b-dfn')} />
          <path d="M 266 212 L 356 228" stroke={segStroke('b-sfn')} strokeWidth={segWidth('b-sfn')} />
        </g>
        <g fontSize="12" fontFamily="ui-monospace, SFMono-Regular, monospace" fontWeight="600">
          {[
            ['L2', 46, 'l2'],
            ['L3', 76, 'l3'],
            ['L4', 110, 'l4'],
            ['L5', 144, 'l5'],
            ['S1', 176, 's1'],
            ['S2', 206, 's2'],
            ['S3', 236, 's3'],
          ].map(([lbl, y, key]) => (
            <text
              key={lbl as string}
              x="12"
              y={y as number}
              fill={activeSegs.has(key as string) ? '#9C5E05' : '#5D574C'}
            >
              {lbl}
            </text>
          ))}
        </g>
        {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
      </svg>
    );
  }

  if (region === 'head-neck') {
    const hotspots: Hotspot[] = [
      { id: 'optic-nerve', x: 170, y: 36, lbl: 'CN II Optic', lx: 184, ly: 40 },
      { id: 'oculomotor-nerve', x: 170, y: 64, lbl: 'CN III', lx: 184, ly: 68 },
      { id: 'trochlear-nerve', x: 170, y: 90, lbl: 'CN IV', lx: 184, ly: 94 },
      { id: 'abducens-nerve', x: 170, y: 116, lbl: 'CN VI', lx: 184, ly: 120 },
      { id: 'trigeminal-nerve', x: 170, y: 146, lbl: 'CN V (V1–V3)', lx: 184, ly: 150 },
      { id: 'facial-nerve', x: 170, y: 178, lbl: 'CN VII Facial', lx: 184, ly: 182 },
      { id: 'vestibulocochlear-nerve', x: 170, y: 206, lbl: 'CN VIII', lx: 184, ly: 210 },
      { id: 'glossopharyngeal-nerve', x: 342, y: 64, lbl: 'CN IX', lx: 356, ly: 68 },
      { id: 'vagus-nerve', x: 342, y: 96, lbl: 'CN X Vagus', lx: 356, ly: 100 },
      { id: 'accessory-nerve', x: 342, y: 128, lbl: 'CN XI', lx: 356, ly: 132 },
      { id: 'hypoglossal-nerve', x: 342, y: 172, lbl: 'CN XII', lx: 356, ly: 176 },
      { id: 'cervical-sympathetic-trunk', x: 342, y: 214, lbl: 'Sympathetic', lx: 356, ly: 218 },
    ];

    return (
      <svg
        viewBox="0 0 468 242"
        className="w-full min-w-[390px] h-auto select-none"
        role="img"
        aria-label="Interactive cranial nerves and skull base foramina diagram"
      >
        <g fontSize="11.5" fill="#5D574C" fontWeight="500">
          <text x="12" y="16">Skull-base exit</text>
          <text x="156" y="16">Anterior / Middle fossa</text>
          <text x="314" y="16">Posterior fossa / Neck</text>
        </g>
        {/* Foramina group boxes */}
        <g fill="#F6F1E5" stroke="#DDD5C4" strokeWidth="1">
          <rect x="10" y="24" width="118" height="24" rx="4" />
          <rect x="10" y="54" width="118" height="72" rx="4" />
          <rect x="10" y="134" width="118" height="24" rx="4" />
          <rect x="10" y="166" width="118" height="52" rx="4" />
        </g>
        <g fontSize="10.5" fill="#5D574C" fontWeight="500">
          <text x="18" y="40">Optic canal</text>
          <text x="18" y="76">Cavernous sinus</text>
          <text x="18" y="92">&amp; Sup. orb. fissure</text>
          <text x="18" y="150">SOF / Rot. / Ovale</text>
          <text x="18" y="190">IAM &amp; Stylomastoid</text>
          <text x="278" y="96" textAnchor="end">Jugular</text>
          <text x="278" y="110" textAnchor="end">foramen</text>
          <text x="278" y="176" textAnchor="end">Hypoglossal</text>
          <text x="278" y="218" textAnchor="end">Carotid bed</text>
        </g>
        <g fill="none" strokeLinecap="round">
          <path d="M 128 36 L 170 36" stroke={segStroke('cn-2')} strokeWidth={segWidth('cn-2')} />
          <path d="M 128 64 L 170 64" stroke={segStroke('cn-3')} strokeWidth={segWidth('cn-3')} />
          <path d="M 128 90 L 170 90" stroke={segStroke('cn-4')} strokeWidth={segWidth('cn-4')} />
          <path d="M 128 116 L 170 116" stroke={segStroke('cn-6')} strokeWidth={segWidth('cn-6')} />
          <path d="M 128 146 L 170 146" stroke={segStroke('cn-5')} strokeWidth={segWidth('cn-5')} />
          <path d="M 128 178 L 170 178" stroke={segStroke('cn-7')} strokeWidth={segWidth('cn-7')} />
          <path d="M 128 206 L 170 206" stroke={segStroke('cn-8')} strokeWidth={segWidth('cn-8')} />
          <path d="M 286 96 L 342 64" stroke={segStroke('cn-9')} strokeWidth={segWidth('cn-9')} />
          <path d="M 286 96 L 342 96" stroke={segStroke('cn-10')} strokeWidth={segWidth('cn-10')} />
          <path d="M 286 96 L 342 128" stroke={segStroke('cn-11')} strokeWidth={segWidth('cn-11')} />
          <path d="M 286 172 L 342 172" stroke={segStroke('cn-12')} strokeWidth={segWidth('cn-12')} />
          <path d="M 286 214 L 342 214" stroke={segStroke('symp')} strokeWidth={segWidth('symp')} />
        </g>
        {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
      </svg>
    );
  }

  if (region === 'thorax') {
    const hotspots: Hotspot[] = [
      { id: 'thorax-vagus-rln', x: 220, y: 54, lbl: 'Vagus / Left RLN (aortic arch)', lx: 234, ly: 58 },
      { id: 'thorax-diaphragm-phrenic', x: 220, y: 102, lbl: 'Phrenic (C3–C5 → Diaphragm)', lx: 234, ly: 106 },
      { id: 'intercostal-nerves', x: 220, y: 150, lbl: 'Intercostal (T1–T11 VAN)', lx: 234, ly: 154 },
      { id: 'thorax-sympathetic-chain', x: 220, y: 198, lbl: 'Sympathetic chain (Stellate)', lx: 234, ly: 202 },
    ];

    return (
      <svg
        viewBox="0 0 468 228"
        className="w-full min-w-[390px] h-auto select-none"
        role="img"
        aria-label="Interactive thoracic nerve pathways diagram"
      >
        <g fontSize="12" fill="#5D574C" fontWeight="500">
          <text x="14" y="18">Origin</text>
          <text x="116" y="18">Anatomical landmark</text>
          <text x="234" y="18">Surgical nerve pathway</text>
        </g>
        <g fontSize="11" fontFamily="ui-monospace, SFMono-Regular, monospace" fill="#5D574C" fontWeight="600">
          <text x="14" y="58">CN X</text>
          <text x="14" y="106">C3–C5</text>
          <text x="14" y="154">T1–T11</text>
          <text x="14" y="202">T1–T12</text>
        </g>
        <g fontSize="10.5" fill="#5D574C">
          <text x="116" y="48">Under aortic arch</text>
          <text x="116" y="96">Anterior to hilum</text>
          <text x="116" y="144">Subcostal groove</text>
          <text x="116" y="192">Rib heads / apex</text>
        </g>
        <g fill="none" strokeLinecap="round">
          <path d="M 68 54 L 220 54" stroke={segStroke('th-vagus')} strokeWidth={segWidth('th-vagus')} />
          <path d="M 68 102 L 220 102" stroke={segStroke('th-phrenic')} strokeWidth={segWidth('th-phrenic')} />
          <path d="M 68 150 L 220 150" stroke={segStroke('th-ic')} strokeWidth={segWidth('th-ic')} />
          <path d="M 68 198 L 220 198" stroke={segStroke('th-symp')} strokeWidth={segWidth('th-symp')} />
        </g>
        {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
      </svg>
    );
  }

  if (region === 'back-spine') {
    const hotspots: Hotspot[] = [
      { id: 'spine-central-cord', x: 214, y: 54, lbl: 'Central cord (C4–C7)', lx: 228, ly: 58 },
      { id: 'spine-brown-sequard', x: 214, y: 102, lbl: 'Brown–Séquard (hemisection)', lx: 228, ly: 106 },
      { id: 'spine-anterior-cord', x: 214, y: 150, lbl: 'Anterior cord (ASA)', lx: 228, ly: 154 },
      { id: 'spine-cauda-equina', x: 214, y: 198, lbl: 'Cauda equina (L2–S5)', lx: 228, ly: 202 },
    ];

    return (
      <svg
        viewBox="0 0 468 232"
        className="w-full min-w-[390px] h-auto select-none"
        role="img"
        aria-label="Interactive spinal cord tract and cauda equina lesion map"
      >
        <g fontSize="12" fill="#5D574C" fontWeight="500">
          <text x="14" y="18">Cord level / tract</text>
          <text x="228" y="18">Spinal injury syndrome</text>
        </g>
        <g fontSize="11" fontFamily="ui-monospace, SFMono-Regular, monospace" fontWeight="600">
          <text x="14" y="58" fill={activeSegs.has('sp-cst') ? '#9C5E05' : '#5D574C'}>Corticospinal</text>
          <text x="14" y="106" fill={activeSegs.has('sp-dc') ? '#9C5E05' : '#5D574C'}>Dorsal cols</text>
          <text x="14" y="154" fill={activeSegs.has('sp-stt') ? '#9C5E05' : '#5D574C'}>Spinothalamic</text>
          <text x="14" y="202" fill={activeSegs.has('sp-cauda') ? '#9C5E05' : '#5D574C'}>Below L1/L2</text>
        </g>
        <g fill="none" strokeLinecap="round">
          <path d="M 118 54 L 214 54" stroke={segStroke('sp-cst')} strokeWidth={segWidth('sp-cst')} />
          <path d="M 118 102 L 214 102" stroke={segStroke('sp-dc')} strokeWidth={segWidth('sp-dc')} />
          <path d="M 118 150 L 214 150" stroke={segStroke('sp-stt')} strokeWidth={segWidth('sp-stt')} />
          <path d="M 118 198 L 214 198" stroke={segStroke('sp-cauda')} strokeWidth={segWidth('sp-cauda')} />
        </g>
        {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
      </svg>
    );
  }

  // Abdomen & pelvis SVG
  const hotspots: Hotspot[] = [
    { id: 'iliohypogastric-nerve', x: 222, y: 44, lbl: 'Iliohypogastric (TAP plane)', lx: 236, ly: 48 },
    { id: 'ilioinguinal-nerve', x: 222, y: 84, lbl: 'Ilioinguinal (inguinal canal)', lx: 236, ly: 88 },
    { id: 'genitofemoral-nerve', x: 222, y: 124, lbl: 'Genitofemoral (deep ring)', lx: 236, ly: 128 },
    { id: 'pudendal-nerve', x: 222, y: 168, lbl: 'Pudendal (Alcock canal)', lx: 236, ly: 172 },
    { id: 'cauda-equina', x: 222, y: 208, lbl: 'Cauda equina (L4/L5 disc)', lx: 236, ly: 212 },
  ];

  return (
    <svg
      viewBox="0 0 468 236"
      className="w-full min-w-[390px] h-auto select-none"
      role="img"
      aria-label="Interactive abdominopelvic, inguinal, and cauda equina nerve pathways diagram"
    >
      <g fontSize="12" fill="#5D574C" fontWeight="500">
        <text x="14" y="18">Spinal roots</text>
        <text x="236" y="18">Surgical nerve pathway</text>
      </g>
      <g fontSize="11.5" fontFamily="ui-monospace, SFMono-Regular, monospace" fontWeight="600">
        <text x="14" y="68" fill={activeSegs.has('ab-l1') ? '#9C5E05' : '#5D574C'}>L1</text>
        <text x="14" y="128" fill={activeSegs.has('ab-l2') ? '#9C5E05' : '#5D574C'}>L1–L2</text>
        <text x="14" y="172" fill={activeSegs.has('ab-s234') ? '#9C5E05' : '#5D574C'}>S2–S4</text>
        <text x="14" y="212" fill={activeSegs.has('ab-cauda') ? '#9C5E05' : '#5D574C'}>L2–Co1</text>
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M 62 64 L 138 44 L 222 44" stroke={segStroke('ab-iliohypo')} strokeWidth={segWidth('ab-iliohypo')} />
        <path d="M 62 64 L 138 84 L 222 84" stroke={segStroke('ab-ilioing')} strokeWidth={segWidth('ab-ilioing')} />
        <path d="M 62 124 L 222 124" stroke={segStroke('ab-genfem')} strokeWidth={segWidth('ab-genfem')} />
        <path d="M 62 168 L 222 168" stroke={segStroke('ab-pud')} strokeWidth={segWidth('ab-pud')} />
        <path d="M 76 208 L 222 208" stroke={segStroke('ab-cauda')} strokeWidth={segWidth('ab-cauda')} />
      </g>
      {renderHotspots(hotspots, activeNode.id, onSelectLesion)}
    </svg>
  );
};

export const NerveMapPanel: React.FC<NerveMapPanelProps> = ({
  region,
  selectedLesionId,
  onChangeRegion,
  onSelectLesion,
  onInspectStructure,
}) => {
  const regionMeta = useMemo(() => getNerveMapRegionMeta(region), [region]);
  const regionNodes = useMemo(() => getLesionNodesForRegion(region), [region]);

  const activeNode = useMemo(() => {
    const found = getRegionalLesionById(selectedLesionId);
    if (found && found.region === region) return found;
    return regionNodes[0];
  }, [selectedLesionId, region, regionNodes]);

  const affectedMuscles = useMemo(
    () => (activeNode ? getAffectedMusclesForRegionalLesion(activeNode.id) : []),
    [activeNode]
  );

  if (!activeNode) return null;

  return (
    <div className="space-y-4">
      {/* Region dropdown selector across all 5 body regions */}
      <div className="flex items-center gap-2 text-xs">
        <label htmlFor="nerve-map-region-select" className="text-atlas-muted shrink-0">
          Region:
        </label>
        <div className="relative flex-1">
          <select
            id="nerve-map-region-select"
            value={region}
            onChange={(e) => onChangeRegion(e.target.value as CuratedRegionId)}
            style={{ WebkitAppearance: 'none', appearance: 'none' }}
            className="w-full rounded-md border border-atlas-border bg-atlas-panel pl-2.5 pr-7 py-1.5 text-xs font-medium text-atlas-ink focus:border-atlas-ochre focus:outline-none cursor-pointer"
          >
            {NERVE_MAP_REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {CURATED_REGIONS.find((c) => c.id === r.id)?.label ?? r.title}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-atlas-muted"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="space-y-1">
        <span className="text-xs font-medium text-atlas-muted">
          {regionMeta.subtitle}
        </span>
        <h2 className="text-xl font-serif font-semibold text-atlas-ink leading-snug">
          {regionMeta.title}
        </h2>
        <p className="text-xs text-atlas-muted leading-relaxed">{regionMeta.description}</p>
      </div>

      {/* Interactive Regional SVG Diagram */}
      <div className="rounded-lg border border-atlas-border bg-atlas-paper/75 p-2.5 overflow-x-auto">
        <RegionSvgDiagram
          region={region}
          activeNode={activeNode}
          onSelectLesion={onSelectLesion}
        />
      </div>

      {/* Quick lesion selector pills */}
      <div className="flex flex-wrap gap-1.5">
        {regionNodes.map((node) => {
          const on = node.id === activeNode.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectLesion(node.id)}
              aria-pressed={on}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                on
                  ? 'border-atlas-artery bg-rose-50 text-atlas-artery'
                  : 'border-atlas-border bg-atlas-panel text-atlas-ink hover:border-atlas-ochre'
              }`}
            >
              {node.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Clinical Findings Card */}
      <div className="rounded-lg border border-atlas-ochre/45 bg-atlas-panelSoft/70 p-3.5 space-y-3 text-xs">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-atlas-artery ">
              Clinical findings
            </span>
            <span className="font-mono text-atlas-muted">{activeNode.roots}</span>
          </div>
          <h3 className="text-base font-serif font-semibold text-atlas-ink">{activeNode.label}</h3>
          <p className="text-atlas-muted italic">{activeNode.eponymOrMechanism}</p>
        </div>

        {activeNode.schematicOnlyInModel && (
          <div className="rounded border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-atlas-muted flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-atlas-ochre" />
            <span>
              <strong>Model note:</strong> {activeNode.shortLabel} is absent as a named mesh in Z-Anatomy; downstream branches and target structures are highlighted on the 3D body.
            </span>
          </div>
        )}

        <dl className="divide-y divide-atlas-border/70 border-t border-atlas-border/70 space-y-2 pt-2">
          <div className="pt-1">
            <dt className="font-semibold text-atlas-ink">Motor deficit</dt>
            <dd className="text-atlas-muted mt-0.5 leading-relaxed">{activeNode.motorSummary}</dd>
          </div>
          <div className="pt-2">
            <dt className="font-semibold text-atlas-ink">Sensory deficit</dt>
            <dd className="text-atlas-muted mt-0.5 leading-relaxed">{activeNode.sensoryDeficit}</dd>
          </div>
          <div className="pt-2">
            <dt className="font-semibold text-atlas-ink">Clinical presentation</dt>
            <dd className="text-atlas-ink mt-0.5 leading-relaxed">{activeNode.clinicalPicture}</dd>
          </div>
        </dl>

        {/* Affected muscles */}
        {affectedMuscles.length > 0 && (
          <div className="pt-2 border-t border-atlas-border/70 space-y-1.5">
            <div className="font-semibold text-atlas-ink">
              Affected muscles highlighted in 3D ({affectedMuscles.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {affectedMuscles.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onInspectStructure(m.id)}
                  className="rounded border border-atlas-border bg-atlas-panel px-2 py-0.5 text-xs font-medium text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink transition-colors"
                >
                  {m.name}
                  {m.extent && m.extent !== 'full' ? (
                    <span className="text-atlas-muted font-normal"> ({m.extent})</span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-atlas-border/70 flex items-center gap-1.5 text-atlas-muted">
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{activeNode.source}</span>
        </div>
      </div>
    </div>
  );
};

// Re-export region metadata for convenience
export { NERVE_MAP_REGIONS };
