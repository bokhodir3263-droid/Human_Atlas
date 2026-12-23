import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  Tag,
  X,
} from 'lucide-react';
import { SceneGuard } from './components/SceneGuard';
import { AnatomyScene, CameraPreset, QuizVisualState } from './components/AnatomyScene';
import { CreditsModal } from './components/CreditsModal';
import { FactsPanel } from './components/FactsPanel';
import { LayersPanel } from './components/LayersPanel';
import { NerveMapPanel } from './components/NerveMapPanel';
import { QuizPanel } from './components/QuizPanel';
import {
  getNerveMapRegionMeta,
  getRegionalLesionById,
  mapStructureToRegionalLesion,
  resolveRegionalLesionHighlights,
} from './data/regionalNerveMaps';
import {
  getMeshesForBase,
  getMeshInfo,
  getSelectionMeshes,
  getStructureById,
  getStructureForMesh,
  getScopeForRecord,
  isMeshInScope,
  isSameSelection,
  resolveSelectionHighlights,
} from './lib/anatomyGraph';
import { buildAllQuizQuestions, filterQuizQuestions } from './lib/quizEngine';
import { getLimbView, isSameLimb, keepSide } from './lib/limbViews';
import { buildShareableUrl, parseViewFromUrl } from './lib/urlState';
import {
  type CameraSnapshot,
  type CuratedRegionId,
  type LayerId,
  type QuizCategoryFilter,
  type QuizModeFilter,
  type QuizRegionFilter,
  type SelectedItem,
  type ViewScope,
} from './types/anatomy';

type SidebarTab = 'facts' | 'nerve-map' | 'quiz';
type MobileSheetSnap = 'peek' | 'half' | 'full';

const DEFAULT_VISIBLE: Record<LayerId, boolean> = {
  bones: true,
  ligaments: true,
  cartilage: true,
  muscles: true,
  arteries: true,
  veins: true,
  nerves: true,
  lymphatics: true,
  organs: true,
};

const DEFAULT_OPACITY: Record<LayerId, number> = {
  bones: 1,
  ligaments: 1,
  cartilage: 1,
  muscles: 1,
  arteries: 1,
  veins: 1,
  nerves: 1,
  lymphatics: 1,
  organs: 1,
};

const STORAGE_KEY = 'anatomy_atlas_progress_v3';

interface QuizAttemptState {
  correct: boolean;
  submittedLabel: string;
  wrongMeshBase: string | null;
}

interface SavedProgress {
  quizIndex: number;
  quizAnswers: Record<string, boolean>;
  quizAttempt: QuizAttemptState | null;
  quizRegionFilter: QuizRegionFilter;
  quizModeFilter: QuizModeFilter;
  quizCategoryFilter: QuizCategoryFilter;
}

const EMPTY_PROGRESS: SavedProgress = {
  quizIndex: 0,
  quizAnswers: {},
  quizAttempt: null,
  quizRegionFilter: 'all',
  quizModeFilter: 'all',
  quizCategoryFilter: 'all',
};

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      quizIndex: typeof parsed.quizIndex === 'number' && parsed.quizIndex >= 0 ? parsed.quizIndex : 0,
      quizAnswers: parsed.quizAnswers && typeof parsed.quizAnswers === 'object' ? parsed.quizAnswers : {},
      quizAttempt: parsed.quizAttempt ?? null,
      quizRegionFilter: parsed.quizRegionFilter ?? 'all',
      quizModeFilter: parsed.quizModeFilter ?? 'all',
      quizCategoryFilter: parsed.quizCategoryFilter ?? 'all',
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export default function App() {
  const initialUrlState = useMemo(
    () => (typeof window !== 'undefined' ? parseViewFromUrl(window.location.search) : {}),
    [],
  );

  const [scope, setScope] = useState<ViewScope>(initialUrlState.scope ?? 'whole-body');
  const [visibleLayers, setVisibleLayers] = useState<Record<LayerId, boolean>>(
    initialUrlState.visibleLayers ?? DEFAULT_VISIBLE,
  );
  const [layerOpacity, setLayerOpacity] = useState<Record<LayerId, number>>(
    initialUrlState.opacity ?? DEFAULT_OPACITY,
  );
  const muscleOpacity = useRef(initialUrlState.opacity?.muscles ?? 1);
  const [showAttachments, setShowAttachments] = useState<boolean>(initialUrlState.showAttachments ?? false);
  const [isolated, setIsolated] = useState<boolean>(initialUrlState.isolated ?? false);
  const [hiddenMeshes, setHiddenMeshes] = useState<Set<string>>(() => new Set(initialUrlState.hidden));
  const [hiddenHistory, setHiddenHistory] = useState<string[][]>([]);

  // Selected structures in click order. The last one is active: it drives the facts, label and camera.
  const [selection, setSelection] = useState<SelectedItem[]>(initialUrlState.selection ?? []);
  const [selectSeveral, setSelectSeveral] = useState(false);
  const activeItem = selection[selection.length - 1];
  const selectedStructureId = activeItem?.kind === 'structure' ? activeItem.id : null;
  const selectedRawMeshName = activeItem?.kind === 'mesh' ? activeItem.name : null;
  const [hoveredMeshName, setHoveredMeshName] = useState<string | null>(null);
  const [hoveredAttachmentLabel, setHoveredAttachmentLabel] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<SidebarTab>('facts');
  const [desktopLayersOpen, setDesktopLayersOpen] = useState(true);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [onePart, setOnePart] = useState(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<MobileSheetSnap>('half');
  const [showCalloutLabel, setShowCalloutLabel] = useState(initialUrlState.label ?? true);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareFallback, setShareFallback] = useState('');
  const [bodyProgress, setBodyProgress] = useState<{ loaded: number; total: number }>({
    loaded: 0,
    total: 0,
  });

  const cameraSnapshotRef = useRef<CameraSnapshot | null>(null);
  const [activeViewPreset, setActiveViewPreset] = useState<'front' | 'back' | 'left' | 'right' | null>(
    initialUrlState.camera ? null : 'front',
  );
  const [cameraPreset, setCameraPreset] = useState<{ preset: CameraPreset; seq: number } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    structureId: string | null;
    rawMeshName: string | null;
    seq: number;
  } | null>(
    initialUrlState.camera || !activeItem
      ? null
      : { structureId: selectedStructureId, rawMeshName: selectedRawMeshName, seq: 1 },
  );

  // Multi-region Nerve Map state (all 5 body regions)
  const [nerveMapRegion, setNerveMapRegion] = useState<CuratedRegionId>('upper-limb');
  const [selectedLesionId, setSelectedLesionId] = useState<string>('musculocutaneous-nerve');

  // Multi-region Quiz state (all 5 regions + 4 modes + structure-type filters)
  const initialProgress = useMemo(() => loadProgress(), []);
  const [quizRegionFilter, setQuizRegionFilter] = useState<QuizRegionFilter>(initialProgress.quizRegionFilter);
  const [quizModeFilter, setQuizModeFilter] = useState<QuizModeFilter>(initialProgress.quizModeFilter);
  const [quizCategoryFilter, setQuizCategoryFilter] = useState<QuizCategoryFilter>(
    initialProgress.quizCategoryFilter,
  );
  const [quizIndex, setQuizIndex] = useState(initialProgress.quizIndex);
  const [quizAttempt, setQuizAttempt] = useState<QuizAttemptState | null>(initialProgress.quizAttempt);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, boolean>>(initialProgress.quizAnswers);

  useEffect(() => {
    try {
      const payload: SavedProgress = {
        quizIndex,
        quizAnswers,
        quizAttempt,
        quizRegionFilter,
        quizModeFilter,
        quizCategoryFilter,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [quizIndex, quizAnswers, quizAttempt, quizRegionFilter, quizModeFilter, quizCategoryFilter]);

  const allQuizQuestions = useMemo(() => buildAllQuizQuestions(), []);

  const quizQuestions = useMemo(
    () => filterQuizQuestions(allQuizQuestions, quizRegionFilter, quizModeFilter, quizCategoryFilter),
    [allQuizQuestions, quizRegionFilter, quizModeFilter, quizCategoryFilter],
  );

  const safeQuizIndex = quizQuestions.length > 0 ? Math.min(quizIndex, quizQuestions.length - 1) : 0;
  const currentQuestion = quizQuestions[safeQuizIndex] ?? null;

  const quizScore = useMemo(() => {
    let correct = 0;
    let total = 0;
    for (const q of quizQuestions) {
      if (q.id in quizAnswers) {
        total += 1;
        if (quizAnswers[q.id]) correct += 1;
      }
    }
    return { correct, total };
  }, [quizQuestions, quizAnswers]);

  const highlight = useMemo(() => {
    if (activeTab === 'nerve-map') {
      return resolveRegionalLesionHighlights(selectedLesionId);
    }
    return resolveSelectionHighlights(selection);
  }, [activeTab, selectedLesionId, selection]);

  const quizVisual = useMemo<QuizVisualState>(() => {
    if (activeTab !== 'quiz' || !currentQuestion) {
      return {
        active: false,
        answered: false,
        markedIds: new Set(),
        correctIds: new Set(),
        wrongMeshBase: null,
        highlightIds: new Set(),
      };
    }
    return {
      active: true,
      answered: quizAttempt !== null,
      markedIds: new Set(currentQuestion.markedIds ?? []),
      correctIds: new Set(currentQuestion.targetIds),
      wrongMeshBase: quizAttempt?.wrongMeshBase ?? null,
      highlightIds: new Set(currentQuestion.highlightIds),
    };
  }, [activeTab, currentQuestion, quizAttempt]);

  const handleBodyTierStatus = useCallback((loaded: number, total: number) => {
    setBodyProgress((prev) => (prev.loaded === loaded && prev.total === total ? prev : { loaded, total }));
  }, []);

  const triggerPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
    if (preset === 'front' || preset === 'back' || preset === 'left' || preset === 'right') {
      setActiveViewPreset(preset);
    } else if (preset === 'back-spine') {
      setActiveViewPreset('back');
    } else {
      setActiveViewPreset('front');
    }
  }, []);

  const handleManualCameraMove = useCallback(() => {
    setActiveViewPreset((prev) => (prev === null ? prev : null));
  }, []);

  const handleChangeScope = useCallback(
    (next: ViewScope) => {
      setScope(next);
      if (selection.some((s) => s.kind === 'mesh' && !isMeshInScope(s.name, next))) {
        setSelection([]);
        setIsolated(false);
      }
      // Switching side shows the same structures, so keep them selected
      if (!isSameLimb(next, scope)) {
        setIsolated(false);
        // Clear selection when jumping into a different isolated region so stale panels don't linger
        if (next !== 'whole-body') {
          setSelection([]);
          setSelectSeveral(false);
        }
      }
      // An earlier zoom to a structure must not override the new region's framing
      setFocusRequest(null);
      triggerPreset(next);
    },
    [scope, triggerPreset, selection],
  );

  const selectStructureById = useCallback((structureId: string, shouldFocus = true) => {
    setActiveTab('facts');
    setSelection([{ kind: 'structure', id: structureId }]);
    const rec = getStructureById(structureId);
    if (rec) {
      setScope((curr) => getScopeForRecord(rec, curr));
      const layerMap: Record<string, LayerId> = {
        bone: 'bones',
        muscle: 'muscles',
        artery: 'arteries',
        vein: 'veins',
        nerve: 'nerves',
        lymph: 'lymphatics',
        organ: 'organs',
      };
      const isCartilage = rec.meshes.some((base) =>
        getMeshesForBase(base).some((name) => getMeshInfo(name)?.layer === 'cartilage'),
      );
      const targetLayer = isCartilage ? 'cartilage' : layerMap[rec.type];
      if (targetLayer) {
        setVisibleLayers((prev) => (prev[targetLayer] ? prev : { ...prev, [targetLayer]: true }));
      }
      if (rec.type === 'muscle') {
        setVisibleLayers((prev) => (prev.nerves ? prev : { ...prev, nerves: true }));
      }
      if (rec.type === 'nerve') {
        setVisibleLayers((prev) => (prev.muscles ? prev : { ...prev, muscles: true }));
      }
    }
    if (shouldFocus) {
      setFocusRequest((prev) => ({ structureId, rawMeshName: null, seq: (prev?.seq ?? 0) + 1 }));
    }
  }, []);

  const handleSubmitQuizAnswer = useCallback(
    (correct: boolean, submittedLabel: string, wrongMeshBase: string | null = null) => {
      if (!currentQuestion || quizAttempt !== null) return;
      setQuizAttempt({ correct, submittedLabel, wrongMeshBase });
      setQuizAnswers((prev) => (currentQuestion.id in prev ? prev : { ...prev, [currentQuestion.id]: correct }));
    },
    [currentQuestion, quizAttempt],
  );

  const handleResetQuiz = useCallback(() => {
    setQuizAttempt(null);
    setQuizAnswers({});
    setQuizIndex(0);
  }, []);

  const handleNextQuizQuestion = useCallback(() => {
    setQuizAttempt(null);
    if (safeQuizIndex + 1 < quizQuestions.length) {
      setQuizIndex(safeQuizIndex + 1);
    } else {
      setQuizAnswers({});
      setQuizIndex(0);
    }
  }, [safeQuizIndex, quizQuestions.length]);

  const handleChangeQuizRegion = useCallback((r: QuizRegionFilter) => {
    setQuizRegionFilter(r);
    setQuizIndex(0);
    setQuizAttempt(null);
    setQuizAnswers({});
  }, []);

  const handleChangeQuizMode = useCallback((m: QuizModeFilter) => {
    setQuizModeFilter(m);
    setQuizIndex(0);
    setQuizAttempt(null);
    setQuizAnswers({});
  }, []);

  const handleChangeQuizCategory = useCallback((c: QuizCategoryFilter) => {
    setQuizCategoryFilter(c);
    setQuizIndex(0);
    setQuizAttempt(null);
    setQuizAnswers({});
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelection([]);
    setSelectSeveral(false);
    setIsolated(false);
  }, []);

  const handleRemoveFromSelection = useCallback(
    (item: SelectedItem) => {
      const rest = selection.filter((x) => !isSameSelection(x, item));
      if (rest.length === 0) handleClearSelection();
      else setSelection(rest);
    },
    [selection, handleClearSelection],
  );

  const handleActivateSelected = useCallback((item: SelectedItem) => {
    setSelection((prev) => [...prev.filter((x) => !isSameSelection(x, item)), item]);
  }, []);

  const handleSelectMesh = useCallback(
    (originalName: string, baseName: string, additive: boolean) => {
      const rec = getStructureForMesh(originalName, baseName);

      if (activeTab === 'quiz' && currentQuestion) {
        if (currentQuestion.kind !== 'find_it' || quizAttempt !== null) return;
        const isCorrect = rec !== null && currentQuestion.targetIds.includes(rec.id);
        handleSubmitQuizAnswer(isCorrect, rec ? rec.name : originalName, isCorrect ? null : baseName);
        return;
      }

      // Two-way 3D -> Multi-region Nerve Map sync
      if (activeTab === 'nerve-map' && rec) {
        const mapped = mapStructureToRegionalLesion(rec.id);
        if (mapped) {
          setNerveMapRegion(mapped.region);
          setSelectedLesionId(mapped.lesionId);
          return;
        }
      }

      const item: SelectedItem =
        rec && !onePart ? { kind: 'structure', id: rec.id } : { kind: 'mesh', name: originalName };
      if (activeTab === 'facts' && (additive || selectSeveral)) {
        if (selection.some((x) => isSameSelection(x, item))) {
          handleRemoveFromSelection(item);
          return;
        }
        setSelection([...selection, item]);
      } else {
        setSelection([item]);
      }

      if (rec && !onePart) {
        if (rec.type === 'muscle') {
          setVisibleLayers((prev) => (prev.nerves ? prev : { ...prev, nerves: true }));
        } else if (rec.type === 'nerve') {
          setVisibleLayers((prev) => (prev.muscles ? prev : { ...prev, muscles: true }));
        }
      }
    },
    [
      activeTab,
      onePart,
      currentQuestion,
      quizAttempt,
      handleSubmitQuizAnswer,
      selection,
      selectSeveral,
      handleRemoveFromSelection,
    ],
  );

  const handleHideCurrent = useCallback(() => {
    // A profile groups related meshes. Individual selections keep exact laterality.
    const toHide = selection.flatMap(getSelectionMeshes);
    if (toHide.length === 0) return;

    setHiddenMeshes((prev) => {
      const next = new Set(prev);
      toHide.forEach((n) => next.add(n));
      return next;
    });
    setHiddenHistory((prev) => [...prev, toHide]);
    handleClearSelection();
  }, [selection, handleClearSelection]);

  const handleUndo = useCallback(() => {
    setHiddenHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setHiddenMeshes((curr) => {
        const next = new Set(curr);
        last.forEach((n) => next.delete(n));
        return next;
      });
      return prev.slice(0, -1);
    });
  }, []);

  const handleResetAll = useCallback(() => {
    setVisibleLayers(DEFAULT_VISIBLE);
    setLayerOpacity(DEFAULT_OPACITY);
    setShowAttachments(false);
    setIsolated(false);
    setHiddenMeshes(new Set());
    setHiddenHistory([]);
    handleClearSelection();
    triggerPreset(scope);
  }, [handleClearSelection, triggerPreset, scope]);

  const handleShowMuscleAttachments = useCallback(() => {
    if (!showAttachments) {
      muscleOpacity.current = layerOpacity.muscles;
      setVisibleLayers((v) => ({ ...v, bones: true }));
      setLayerOpacity((op) => ({ ...op, muscles: Math.min(op.muscles, 0.45) }));
      if (!['upper-limb', 'both-upper-limbs', 'whole-body'].includes(scope)) {
        setScope('upper-limb');
        setSelection([]);
        triggerPreset('upper-limb');
      }
    } else {
      setLayerOpacity((op) => ({ ...op, muscles: muscleOpacity.current }));
    }
    setShowAttachments(!showAttachments);
  }, [showAttachments, layerOpacity, scope, triggerPreset]);
  const currentLink = useCallback(
    () =>
      buildShareableUrl({
        opacity: layerOpacity,
        label: showCalloutLabel,
        hidden: hiddenMeshes,
        selection,
        scope,
        visibleLayers,
        showAttachments,
        isolated,
        camera: cameraSnapshotRef.current,
      }),
    [selection, scope, visibleLayers, showAttachments, isolated, layerOpacity, showCalloutLabel, hiddenMeshes],
  );

  useEffect(() => {
    const readView = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      detail.url = currentLink();
      detail.name = getStructureById(selectedStructureId)?.name || selectedRawMeshName || 'Regional anatomy';
    };
    const jump = (event: Event) => {
      const id = (event as CustomEvent).detail;
      if (getStructureById(id)) {
        setIsolated(false);
        setHiddenMeshes(new Set());
        setHiddenHistory([]);
        selectStructureById(id, true);
        event.preventDefault();
      }
    };
    window.addEventListener('atlas-view', readView);
    window.addEventListener('atlas-select', jump);
    return () => {
      window.removeEventListener('atlas-view', readView);
      window.removeEventListener('atlas-select', jump);
    };
  }, [currentLink, selectedStructureId, selectedRawMeshName, selectStructureById]);

  const handleShareView = useCallback(async () => {
    const url = currentLink();
    const host =
      window.parent !== window && new URLSearchParams(location.search).has('embedded') ? window.parent : window;
    host.history.replaceState(host.history.state, '', url);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      setShareFallback(url);
      return;
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2000);
  }, [currentLink]);

  const handleSearchSelect = useCallback(
    (kind: 'record' | 'mesh', id: string) => {
      if (kind === 'record') {
        selectStructureById(id, true);
      } else {
        setActiveTab('facts');
        const info = getMeshInfo(id);
        if (!info) return;
        setScope((current) => (isMeshInScope(id, current) ? current : 'whole-body'));
        setVisibleLayers((prev) => ({ ...prev, [info.layer]: true }));
        setHiddenMeshes((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setSelection([{ kind: 'mesh', name: id }]);
        setFocusRequest((prev) => ({ structureId: null, rawMeshName: id, seq: (prev?.seq ?? 0) + 1 }));
      }
      setMobileLayersOpen(false);
    },
    [selectStructureById],
  );

  useEffect(() => {
    function part(event: Event) {
      const name = (event as CustomEvent).detail;
      if (getMeshInfo(name)) {
        handleSearchSelect('mesh', name);
        event.preventDefault();
      }
    }
    window.addEventListener('atlas-part', part);
    return () => window.removeEventListener('atlas-part', part);
  }, [handleSearchSelect]);

  // Switch to the active nerve map's body region when opening or switching Nerve Map
  const handleChangeNerveMapRegion = useCallback(
    (nextRegion: CuratedRegionId) => {
      const meta = getNerveMapRegionMeta(nextRegion);
      setNerveMapRegion(nextRegion);
      setSelectedLesionId(meta.defaultLesionId);
      setIsolated(false);
      const nextScope = keepSide(nextRegion, scope);
      setScope(nextScope);
      setVisibleLayers((prev) => ({
        ...prev,
        bones: true,
        muscles: true,
        nerves: true,
        organs: nextRegion === 'thorax' || nextRegion === 'abdomen-pelvis' ? true : prev.organs,
      }));
      triggerPreset(nextScope);
    },
    [scope, triggerPreset],
  );

  const handleEnterNerveMap = useCallback(() => {
    setActiveTab('nerve-map');
    setIsolated(false);
    let targetRegion: CuratedRegionId = nerveMapRegion;
    // Treat every side of a limb like its main view
    const limbView = getLimbView(scope);
    const region = limbView ? limbView.limb.scopes[limbView.limb.defaultSide] : scope;
    if (selectedStructureId) {
      const mapped = mapStructureToRegionalLesion(selectedStructureId);
      if (mapped) {
        targetRegion = mapped.region;
        setNerveMapRegion(mapped.region);
        setSelectedLesionId(mapped.lesionId);
      }
    } else if (
      region === 'upper-limb' ||
      region === 'lower-limbs' ||
      region === 'head-neck' ||
      region === 'thorax' ||
      region === 'abdomen-pelvis' ||
      region === 'back-spine'
    ) {
      targetRegion = region;
      const meta = getNerveMapRegionMeta(region);
      setNerveMapRegion(region);
      setSelectedLesionId(meta.defaultLesionId);
    } else if (region === 'brain') {
      targetRegion = 'head-neck';
      const meta = getNerveMapRegionMeta('head-neck');
      setNerveMapRegion('head-neck');
      setSelectedLesionId(meta.defaultLesionId);
    } else if (region === 'pelvis-perineum') {
      targetRegion = 'abdomen-pelvis';
      setNerveMapRegion('abdomen-pelvis');
      setSelectedLesionId('pudendal-nerve');
    } else if (region === 'left-hand') {
      targetRegion = 'upper-limb';
      setNerveMapRegion('upper-limb');
      setSelectedLesionId('ulnar-nerve');
    } else if (region === 'left-foot') {
      targetRegion = 'lower-limbs';
      setNerveMapRegion('lower-limbs');
      setSelectedLesionId('tibial-nerve');
    }
    const nextScope = keepSide(targetRegion, scope);
    setScope(nextScope);
    setVisibleLayers((prev) => ({ ...prev, bones: true, muscles: true, nerves: true }));
    triggerPreset(nextScope);
  }, [nerveMapRegion, scope, selectedStructureId, triggerPreset]);

  const handleSelectLesion = useCallback(
    (lesionId: string) => {
      const node = getRegionalLesionById(lesionId);
      const targetRegion = node?.region ?? nerveMapRegion;
      setNerveMapRegion(targetRegion);
      setSelectedLesionId(lesionId);
      const nextScope = keepSide(targetRegion, scope);
      if (scope !== nextScope) {
        setScope(nextScope);
        triggerPreset(nextScope);
      }
      setVisibleLayers((prev) => ({ ...prev, bones: true, muscles: true, nerves: true }));
    },
    [nerveMapRegion, scope, triggerPreset],
  );

  // Enter Quiz and automatically frame the active question's body region
  const handleEnterQuiz = useCallback(() => {
    setActiveTab('quiz');
    setIsolated(false);
    const targetScope = keepSide(currentQuestion?.region ?? 'upper-limb', scope);
    setScope(targetScope);
    setVisibleLayers((prev) => ({
      ...prev,
      bones: true,
      cartilage: true,
      muscles: true,
      arteries: true,
      veins: true,
      nerves: true,
      lymphatics: true,
      organs: true,
    }));
    triggerPreset(targetScope);
  }, [currentQuestion?.region, scope, triggerPreset]);

  // Keep the 3D scene framed on the active Quiz question's body region & auto-focus Name-It/Link-It targets
  useEffect(() => {
    if (activeTab !== 'quiz' || !currentQuestion) return;
    const desiredScope = keepSide(quizRegionFilter !== 'all' ? quizRegionFilter : currentQuestion.region, scope);
    if (scope !== desiredScope) {
      setScope(desiredScope);
      triggerPreset(desiredScope);
    }
    if (currentQuestion.markedIds && currentQuestion.markedIds.length > 0 && !quizAttempt) {
      setFocusRequest((prev) => ({
        structureId: currentQuestion.markedIds![0],
        rawMeshName: null,
        seq: (prev?.seq ?? 0) + 1,
      }));
    }
  }, [activeTab, currentQuestion, quizAttempt, quizRegionFilter, scope, triggerPreset]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (creditsOpen) {
        if (e.key === 'Escape') setCreditsOpen(false);
        return;
      }
      if (e.key === 'Escape') handleClearSelection();
      else if (e.key === '1') triggerPreset('front');
      else if (e.key === '2') triggerPreset('back');
      else if (e.key === '3') triggerPreset('left');
      else if (e.key === '4') triggerPreset('right');
      else if (e.repeat || creditsOpen) return;
      else if (e.key.toLowerCase() === 'h' && activeTab === 'facts') handleHideCurrent();
      else if (e.key.toLowerCase() === 'u' && activeTab !== 'quiz') handleUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, creditsOpen, handleClearSelection, handleHideCurrent, handleUndo, triggerPreset]);

  const hoveredLabel = useMemo(() => {
    if (!hoveredMeshName) return null;
    const rec = getStructureForMesh(hoveredMeshName);
    return rec ? rec.name : hoveredMeshName.replace(/\.[lr]$/, '');
  }, [hoveredMeshName]);

  const xrayActive =
    (!quizVisual.active && highlight.xrayNerveMeshBases.size > 0) || (quizVisual.active && quizVisual.answered);

  const isStreamingBody =
    scope !== 'upper-limb' && bodyProgress.total > 0 && bodyProgress.loaded < bodyProgress.total;

  const mobileSheetHeightClass =
    mobileSheetSnap === 'peek' ? 'h-[118px]' : mobileSheetSnap === 'half' ? 'h-[36vh]' : 'h-[76vh]';

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-atlas-paper text-atlas-ink">
      {/* Top Header */}
      <header className="h-12 shrink-0 border-b border-atlas-border bg-atlas-panel px-3 sm:px-4 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-layers-toggle
            onClick={() => setDesktopLayersOpen((v) => !v)}
            className="hidden md:inline-flex items-center justify-center p-1.5 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre"
            title={desktopLayersOpen ? 'Hide layers panel' : 'Show layers panel'}
            aria-label={desktopLayersOpen ? 'Hide layers panel' : 'Show layers panel'}
          >
            {desktopLayersOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileLayersOpen(true)}
            className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-atlas-border bg-atlas-panelSoft text-xs font-medium text-atlas-ink"
          >
            <Layers className="w-3.5 h-3.5" />
            Layers
          </button>

          <h1 className="hidden sm:block font-serif text-base sm:text-lg font-semibold tracking-tight truncate">
            Regional anatomy
          </h1>

          <button
            className="draft"
            onClick={() => setCreditsOpen(true)}
            title="Unreviewed teaching material. See sources and limits."
          >
            Study drafts
          </button>
          {isStreamingBody && (
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-atlas-border bg-atlas-panel px-2 py-0.5 text-xs text-atlas-muted">
              <Loader2 className="w-3 h-3 animate-spin text-atlas-ochre" />
              <span>
                Body {bodyProgress.loaded}/{bodyProgress.total}
              </span>
            </span>
          )}
        </div>

        {/* Top-Right Tools */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="pick-mode"
            aria-pressed={onePart}
            title="Pick just one mesh on either side of the body"
            onClick={() => setOnePart(!onePart)}
          >
            {onePart ? 'Single part' : 'Linked parts'}
          </button>
          <button
            type="button"
            aria-label="Share view"
            onClick={handleShareView}
            title="Copy shareable link restoring selection, layers, and camera"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs transition-colors ${
              shareCopied
                ? 'border-atlas-teal bg-teal-50 text-atlas-teal'
                : 'border-atlas-border text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre'
            }`}
          >
            {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{shareCopied ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCalloutLabel((v) => !v)}
            aria-pressed={showCalloutLabel}
            title="Toggle lateral leader-line label"
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border text-xs transition-colors ${
              showCalloutLabel
                ? 'border-atlas-ochre/60 bg-atlas-panelSoft text-atlas-ink'
                : 'border-atlas-border text-atlas-muted hover:text-atlas-ink'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Label</span>
          </button>

          <button
            type="button"
            aria-label="Data and credits"
            onClick={() => setCreditsOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-atlas-border text-xs text-atlas-muted hover:text-atlas-ink hover:border-atlas-ochre"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Credits</span>
          </button>

          <button className="model-credit" onClick={() => setCreditsOpen(true)}>
            Z-Anatomy · CC BY-SA 4.0
          </button>
        </div>
      </header>
      {shareFallback && (
        <div className="copy-row">
          <label htmlFor="regional-link">Copy view link</label>
          <input id="regional-link" value={shareFallback} readOnly autoFocus onFocus={(e) => e.target.select()} />
          <button onClick={() => setShareFallback('')}>Done</button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Left Rail: Scope + Search + Attachments + 8 Layers */}
        {desktopLayersOpen && (
          <aside
            aria-label="Layers and search"
            className="hidden md:flex md:flex-col w-[304px] shrink-0 border-r border-atlas-border bg-atlas-panelSoft/55 p-3.5 overflow-y-auto atlas-scroll justify-between gap-4"
          >
            <LayersPanel
              scope={scope}
              visibleLayers={visibleLayers}
              layerOpacity={layerOpacity}
              showAttachments={showAttachments}
              hiddenCount={hiddenMeshes.size}
              isolated={isolated}
              canUndo={hiddenHistory.length > 0}
              onChangeScope={handleChangeScope}
              onToggleLayer={(layer) => setVisibleLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))}
              onChangeOpacity={(layer, value) => setLayerOpacity((prev) => ({ ...prev, [layer]: value }))}
              onToggleAttachments={handleShowMuscleAttachments}
              onSelectSearchResult={handleSearchSelect}
              onSolo={(id) => {
                setVisibleLayers(
                  Object.fromEntries(Object.keys(DEFAULT_VISIBLE).map((k) => [k, !id || id === k])) as Record<
                    LayerId,
                    boolean
                  >,
                );
                setLayerOpacity(DEFAULT_OPACITY);
                setIsolated(false);
                setShowAttachments(false);
                setHiddenMeshes(new Set());
                setHiddenHistory([]);
                handleClearSelection();
                triggerPreset(scope);
                setMobileLayersOpen(false);
              }}
              onUndo={handleUndo}
              onResetAll={handleResetAll}
            />
            <div className="pt-3 border-t border-atlas-border text-xs text-atlas-muted leading-relaxed">
              <button className="text-left" onClick={() => setCreditsOpen(true)}>
                Adapted from Musi’s Live Anatomy Atlas · GPLv3+
                <br />
                Z-Anatomy · BodyParts3D © DBCLS
              </button>
            </div>
          </aside>
        )}

        {/* Center 3D Viewport */}
        <main className="flex-1 min-w-0 relative flex flex-col">
          <div className="flex-1 relative min-h-0">
            <SceneGuard>
              <AnatomyScene
                scope={scope}
                visibleLayers={visibleLayers}
                layerOpacity={layerOpacity}
                showAttachments={showAttachments}
                isolated={isolated}
                hiddenMeshes={hiddenMeshes}
                highlight={highlight}
                selectedStructureId={selectedStructureId}
                selectedRawMeshName={selectedRawMeshName}
                hoveredMeshName={hoveredMeshName}
                quizVisual={quizVisual}
                cameraPreset={cameraPreset}
                focusRequest={focusRequest}
                initialCamera={initialUrlState.camera ?? null}
                cameraSnapshotRef={cameraSnapshotRef}
                showCalloutLabel={showCalloutLabel && activeTab === 'facts' && !mobileLayersOpen && !creditsOpen}
                selectSeveral={selectSeveral && activeTab === 'facts'}
                onSelectMesh={handleSelectMesh}
                onHoverMesh={setHoveredMeshName}
                onUnhoverMesh={(name) => setHoveredMeshName((prev) => (prev === name ? null : prev))}
                onHoverAttachment={setHoveredAttachmentLabel}
                onClearSelection={handleClearSelection}
                onManualCameraMove={handleManualCameraMove}
                onBodyTierStatus={handleBodyTierStatus}
              />
            </SceneGuard>

            {/* Hover Name Pill (hidden while answering Quiz so hovering never spoils Find-It / Name-It) */}
            {(hoveredAttachmentLabel || hoveredLabel) && !(activeTab === 'quiz' && !quizAttempt) && (
              <div
                className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 rounded-full border bg-atlas-panel/95 px-3 py-1 text-xs font-medium text-atlas-ink shadow-sm flex items-center gap-1.5 ${
                  hoveredAttachmentLabel ? 'border-atlas-ochre/60' : 'border-[#8B3FA8]/40'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    hoveredAttachmentLabel ? 'bg-atlas-ochre' : 'bg-[#8B3FA8]'
                  }`}
                />
                <span>{hoveredAttachmentLabel ?? hoveredLabel}</span>
              </div>
            )}

            {/* Isolate Mode Active Banner */}
            {isolated && highlight.hasFocus && !quizVisual.active && (
              <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-md border border-atlas-pick/60 bg-atlas-panel/95 px-2.5 py-1 text-xs text-atlas-ink shadow-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-atlas-pick" />
                <span className="font-medium">Only the picked part is shown</span>
                <button
                  type="button"
                  onClick={() => setIsolated(false)}
                  className="text-atlas-ochreLink underline underline-offset-2 hover:text-atlas-ink"
                >
                  Show all
                </button>
              </div>
            )}

            {/* Quiz Mode Prompt Pill over Canvas */}
            {activeTab === 'quiz' && currentQuestion && !quizAttempt && (
              <div className="pointer-events-none absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-10 max-w-md rounded-lg border border-atlas-teal/40 bg-atlas-panel/95 px-3.5 py-2 text-xs text-atlas-ink shadow-sm flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-atlas-teal shrink-0" />
                <span className="font-medium">{currentQuestion.prompt}</span>
              </div>
            )}

            {/* Bottom HUD strip */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {xrayActive && (
                  <div className="rounded-md border border-atlas-border bg-atlas-panel/92 px-2 py-1 sm:px-2.5 sm:py-1.5 text-xs text-atlas-muted shadow-sm flex items-center gap-1.5 sm:gap-2">
                    <svg width="20" height="8" aria-hidden="true" className="shrink-0">
                      <line
                        x1="1"
                        y1="4"
                        x2="19"
                        y2="4"
                        stroke="#C98508"
                        strokeWidth="2.5"
                        strokeDasharray="4 3"
                      />
                    </svg>
                    <span className="sm:hidden">Dashed = deep nerve</span>
                    <span className="hidden sm:inline">Dashed gold = nerve behind muscle</span>
                  </div>
                )}

                {showAttachments && !quizVisual.active && (
                  <div className="rounded-md border border-atlas-border bg-atlas-panel/92 px-2.5 py-1 text-xs text-atlas-muted shadow-sm flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-atlas-artery" />
                      <span>Origin</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                      <span>Insertion</span>
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
                {/* Camera view presets (Front, Back, Lateral, Medial) right next to key hints */}
                <div
                  className="pointer-events-auto inline-flex items-center rounded-md border border-atlas-border bg-atlas-panel p-0.5 text-xs shadow-sm"
                  role="group"
                  aria-label="Camera views"
                >
                  {(
                    [
                      ['front', 'Front'],
                      ['back', 'Back'],
                      ['left', 'Lateral'],
                      ['right', 'Medial'],
                    ] as Array<['front' | 'back' | 'left' | 'right', string]>
                  ).map(([preset, label]) => {
                    const isActive = activeViewPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => triggerPreset(preset)}
                        className={`px-2 py-1 rounded transition-colors font-medium ${
                          isActive
                            ? 'bg-atlas-ochre text-atlas-panel'
                            : 'text-atlas-ink/85 hover:bg-atlas-panelSoft hover:text-atlas-ink'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Desktop / tablet keyboard navigation hint */}
                <div className="hidden 2xl:flex items-center gap-2 rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1 text-xs text-atlas-muted shadow-sm">
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1 py-0.5 font-mono text-xs leading-none text-atlas-ink">
                      ←↑↓→
                    </kbd>
                    <span>Rotate 3D</span>
                  </span>
                  <span aria-hidden="true" className="text-atlas-border">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1 py-0.5 font-mono text-xs leading-none text-atlas-ink">
                      WASD
                    </kbd>
                    <span>Move</span>
                  </span>
                  <span aria-hidden="true" className="text-atlas-border">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-atlas-border bg-atlas-panelSoft px-1 py-0.5 font-mono text-xs leading-none text-atlas-ink">
                      Q/E
                    </kbd>
                    <span>Zoom</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Bottom Sheet */}
          <section
            aria-label="Anatomy details and quiz"
            className={`md:hidden shrink-0 border-t border-atlas-border bg-atlas-panel flex flex-col transition-all duration-200 ${mobileSheetHeightClass}`}
          >
            <div className="shrink-0 px-3 pt-1.5 pb-2 border-b border-atlas-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-1" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'facts'}
                  onClick={() => {
                    setActiveTab('facts');
                    if (mobileSheetSnap === 'peek') setMobileSheetSnap('half');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    activeTab === 'facts' ? 'bg-atlas-ochre text-atlas-panel' : 'text-atlas-muted bg-atlas-panelSoft'
                  }`}
                >
                  Facts
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'nerve-map'}
                  onClick={() => {
                    handleEnterNerveMap();
                    if (mobileSheetSnap === 'peek') setMobileSheetSnap('half');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    activeTab === 'nerve-map' ? 'bg-atlas-ochre text-atlas-panel' : 'text-atlas-muted bg-atlas-panelSoft'
                  }`}
                >
                  Nerve map
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'quiz'}
                  onClick={() => {
                    handleEnterQuiz();
                    if (mobileSheetSnap === 'peek') setMobileSheetSnap('half');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 ${
                    activeTab === 'quiz' ? 'bg-atlas-teal text-atlas-panel' : 'text-atlas-muted bg-atlas-panelSoft'
                  }`}
                >
                  <span>Quiz</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMobileSheetSnap((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'))}
                aria-label="Resize panel"
                className="inline-flex items-center gap-1 rounded border border-atlas-border px-2 py-1 text-xs text-atlas-muted"
              >
                {mobileSheetSnap === 'full' ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Minimise</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>{mobileSheetSnap === 'peek' ? 'Open' : 'Expand'}</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 atlas-scroll">
              {activeTab === 'facts' ? (
                <FactsPanel
                  selectedStructureId={selectedStructureId}
                  selectedRawMeshName={selectedRawMeshName}
                  selection={selection}
                  selectSeveral={selectSeveral}
                  onToggleSelectSeveral={() => setSelectSeveral((v) => !v)}
                  onActivateSelected={handleActivateSelected}
                  onRemoveSelected={handleRemoveFromSelection}
                  isolated={isolated}
                  showAttachments={showAttachments}
                  onSelectStructure={(id) => selectStructureById(id, true)}
                  onToggleIsolate={() => setIsolated((v) => !v)}
                  onShowMuscleAttachments={handleShowMuscleAttachments}
                  onHideCurrent={handleHideCurrent}
                  onClearSelection={handleClearSelection}
                  onStartQuiz={handleEnterQuiz}
                />
              ) : activeTab === 'nerve-map' ? (
                <NerveMapPanel
                  region={nerveMapRegion}
                  selectedLesionId={selectedLesionId}
                  onChangeRegion={handleChangeNerveMapRegion}
                  onSelectLesion={handleSelectLesion}
                  onInspectStructure={(id) => selectStructureById(id, true)}
                />
              ) : (
                <QuizPanel
                  questions={quizQuestions}
                  currentIndex={safeQuizIndex}
                  regionFilter={quizRegionFilter}
                  modeFilter={quizModeFilter}
                  categoryFilter={quizCategoryFilter}
                  onChangeRegionFilter={handleChangeQuizRegion}
                  onChangeModeFilter={handleChangeQuizMode}
                  onChangeCategoryFilter={handleChangeQuizCategory}
                  attempt={quizAttempt}
                  score={quizScore}
                  onSubmitAnswer={(ok, lbl) => handleSubmitQuizAnswer(ok, lbl, null)}
                  onNextQuestion={handleNextQuizQuestion}
                  onResetQuiz={handleResetQuiz}
                  onInspectStructure={(id) => selectStructureById(id, true)}
                />
              )}
            </div>
          </section>
        </main>

        {/* Desktop Right Sidebar: Facts | Nerve map | Quiz */}
        <aside
          aria-label="Facts, Nerve map, and Quiz sidebar"
          className={`hidden md:flex md:flex-col shrink-0 border-l border-atlas-border bg-atlas-panel transition-all duration-200 ${
            activeTab === 'nerve-map' ? 'w-[450px] lg:w-[510px]' : 'w-96'
          }`}
        >
          <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-atlas-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-4" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'facts'}
                onClick={() => setActiveTab('facts')}
                className={`pb-1 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'facts'
                    ? 'border-atlas-ochre text-atlas-ink'
                    : 'border-transparent text-atlas-muted hover:text-atlas-ink'
                }`}
              >
                Facts
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'nerve-map'}
                onClick={handleEnterNerveMap}
                className={`pb-1 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'nerve-map'
                    ? 'border-atlas-ochre text-atlas-ink'
                    : 'border-transparent text-atlas-muted hover:text-atlas-ink'
                }`}
              >
                Nerve map
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'quiz'}
                onClick={handleEnterQuiz}
                className={`pb-1 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'quiz'
                    ? 'border-atlas-teal text-atlas-ink'
                    : 'border-transparent text-atlas-muted hover:text-atlas-ink'
                }`}
              >
                Quiz
              </button>
            </div>
          </div>

          <div
            key={activeTab + selectedStructureId + selectedRawMeshName}
            className="flex-1 overflow-y-auto p-4 atlas-scroll"
          >
            {activeTab === 'facts' ? (
              <FactsPanel
                selectedStructureId={selectedStructureId}
                selectedRawMeshName={selectedRawMeshName}
                selection={selection}
                selectSeveral={selectSeveral}
                onToggleSelectSeveral={() => setSelectSeveral((v) => !v)}
                onActivateSelected={handleActivateSelected}
                onRemoveSelected={handleRemoveFromSelection}
                isolated={isolated}
                showAttachments={showAttachments}
                onSelectStructure={(id) => selectStructureById(id, true)}
                onToggleIsolate={() => setIsolated((v) => !v)}
                onShowMuscleAttachments={handleShowMuscleAttachments}
                onHideCurrent={handleHideCurrent}
                onClearSelection={handleClearSelection}
                onStartQuiz={handleEnterQuiz}
              />
            ) : activeTab === 'nerve-map' ? (
              <NerveMapPanel
                region={nerveMapRegion}
                selectedLesionId={selectedLesionId}
                onChangeRegion={handleChangeNerveMapRegion}
                onSelectLesion={handleSelectLesion}
                onInspectStructure={(id) => selectStructureById(id, true)}
              />
            ) : (
              <QuizPanel
                questions={quizQuestions}
                currentIndex={safeQuizIndex}
                regionFilter={quizRegionFilter}
                modeFilter={quizModeFilter}
                categoryFilter={quizCategoryFilter}
                onChangeRegionFilter={handleChangeQuizRegion}
                onChangeModeFilter={handleChangeQuizMode}
                onChangeCategoryFilter={handleChangeQuizCategory}
                attempt={quizAttempt}
                score={quizScore}
                onSubmitAnswer={(ok, lbl) => handleSubmitQuizAnswer(ok, lbl, null)}
                onNextQuestion={handleNextQuizQuestion}
                onResetQuiz={handleResetQuiz}
                onInspectStructure={(id) => selectStructureById(id, true)}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Layers Slide-Over Drawer */}
      {mobileLayersOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="fixed inset-0 bg-black/35" onClick={() => setMobileLayersOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] h-full bg-atlas-panel border-r border-atlas-border p-4 overflow-y-auto atlas-scroll space-y-4">
            <div className="flex items-center justify-between border-b border-atlas-border pb-2.5">
              <span className="font-serif font-semibold text-base">Layers &amp; Search</span>
              <button
                type="button"
                onClick={() => setMobileLayersOpen(false)}
                aria-label="Close layers"
                className="p-1 rounded border border-atlas-border text-atlas-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <LayersPanel
              scope={scope}
              visibleLayers={visibleLayers}
              layerOpacity={layerOpacity}
              showAttachments={showAttachments}
              hiddenCount={hiddenMeshes.size}
              isolated={isolated}
              canUndo={hiddenHistory.length > 0}
              onChangeScope={(next) => {
                handleChangeScope(next);
                // Stay open after picking a limb, so its side switch can be used
                if (!getLimbView(next) || isSameLimb(next, scope)) setMobileLayersOpen(false);
              }}
              onToggleLayer={(layer) => setVisibleLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))}
              onChangeOpacity={(layer, value) => setLayerOpacity((prev) => ({ ...prev, [layer]: value }))}
              onToggleAttachments={handleShowMuscleAttachments}
              onSelectSearchResult={handleSearchSelect}
              onSolo={(id) => {
                setVisibleLayers(
                  Object.fromEntries(Object.keys(DEFAULT_VISIBLE).map((k) => [k, !id || id === k])) as Record<
                    LayerId,
                    boolean
                  >,
                );
                setLayerOpacity(DEFAULT_OPACITY);
                setIsolated(false);
                setShowAttachments(false);
                setHiddenMeshes(new Set());
                setHiddenHistory([]);
                handleClearSelection();
                triggerPreset(scope);
                setMobileLayersOpen(false);
              }}
              onUndo={handleUndo}
              onResetAll={handleResetAll}
            />
          </div>
        </div>
      )}

      <CreditsModal open={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </div>
  );
}
