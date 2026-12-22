import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, RotateCcw, Send, XCircle } from 'lucide-react';
import { getStructureById, stripSide } from '../lib/anatomyGraph';
import { getNameSuggestions, matchSpotTestAnswer } from '../lib/quizEngine';
import {
  CURATED_REGIONS,
  type QuizCategoryFilter,
  type QuizMode,
  type QuizModeFilter,
  type QuizQuestion,
  type QuizRegionFilter,
} from '../types/anatomy';

interface QuizPanelProps {
  questions: QuizQuestion[];
  currentIndex: number;
  regionFilter: QuizRegionFilter;
  modeFilter: QuizModeFilter;
  categoryFilter: QuizCategoryFilter;
  onChangeRegionFilter: (region: QuizRegionFilter) => void;
  onChangeModeFilter: (mode: QuizModeFilter) => void;
  onChangeCategoryFilter: (cat: QuizCategoryFilter) => void;
  attempt: {
    correct: boolean;
    submittedLabel: string;
  } | null;
  score: { correct: number; total: number };
  onSubmitAnswer: (correct: boolean, submittedLabel: string) => void;
  onNextQuestion: () => void;
  onResetQuiz: () => void;
  onInspectStructure: (structureId: string) => void;
}

const MODE_LABELS: Record<QuizMode, { badge: string; instruction: string }> = {
  find_it: { badge: 'Find it', instruction: 'Click directly on the 3D body' },
  name_it: { badge: 'Name it · Spot test', instruction: 'Type or pick the highlighted structure' },
  link_it: { badge: 'Link it', instruction: 'Identify the anatomical relationship' },
  clinical: { badge: 'Clinical vignette', instruction: 'Localise the lesion from the deficit' },
};

const REGION_LABEL_MAP = new Map(CURATED_REGIONS.map((r) => [r.id, r.shortLabel]));

export const QuizPanel: React.FC<QuizPanelProps> = ({
  questions,
  currentIndex,
  regionFilter,
  modeFilter,
  categoryFilter,
  onChangeRegionFilter,
  onChangeModeFilter,
  onChangeCategoryFilter,
  attempt,
  score,
  onSubmitAnswer,
  onNextQuestion,
  onResetQuiz,
  onInspectStructure,
}) => {
  const question = questions[currentIndex] ?? null;
  const [spotInput, setSpotInput] = useState('');

  useEffect(() => {
    setSpotInput('');
  }, [question?.id, attempt]);

  const spotSuggestions = useMemo(() => getNameSuggestions(spotInput), [spotInput]);

  const handleSubmitSpot = (overrideText?: string) => {
    if (!question || attempt) return;
    const text = (overrideText ?? spotInput).trim();
    if (!text) return;
    const ok = matchSpotTestAnswer(text, question.targetIds);
    onSubmitAnswer(ok, text);
  };

  return (
    <div className="space-y-4">
      {/* Region, Mode & Structure-Type Dropdown Selectors */}
      <div className="space-y-2 text-xs">
        <div className="grid grid-cols-12 items-center gap-2">
          <label htmlFor="quiz-region-filter" className="col-span-3 text-atlas-muted">
            Region:
          </label>
          <div className="relative col-span-9">
            <select
              id="quiz-region-filter"
              value={regionFilter}
              onChange={(e) => onChangeRegionFilter(e.target.value as QuizRegionFilter)}
              style={{ WebkitAppearance: 'none', appearance: 'none' }}
              className="w-full rounded-md border border-atlas-border bg-atlas-panel pl-2.5 pr-7 py-1.5 text-xs font-medium text-atlas-ink focus:border-atlas-ochre focus:outline-none cursor-pointer"
            >
              <option value="all">All regions</option>
              {CURATED_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-atlas-muted"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="grid grid-cols-12 items-center gap-2">
          <label htmlFor="quiz-mode-filter" className="col-span-3 text-atlas-muted">
            Mode:
          </label>
          <div className="relative col-span-9">
            <select
              id="quiz-mode-filter"
              value={modeFilter}
              onChange={(e) => onChangeModeFilter(e.target.value as QuizModeFilter)}
              style={{ WebkitAppearance: 'none', appearance: 'none' }}
              className="w-full rounded-md border border-atlas-border bg-atlas-panel pl-2.5 pr-7 py-1.5 text-xs font-medium text-atlas-ink focus:border-atlas-ochre focus:outline-none cursor-pointer"
            >
              <option value="all">All modes</option>
              <option value="find_it">Find it (click 3D body)</option>
              <option value="name_it">Name it (spot test)</option>
              <option value="link_it">Link it (relationships)</option>
              <option value="clinical">Clinical vignettes</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-atlas-muted"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="grid grid-cols-12 items-center gap-2">
          <label htmlFor="quiz-type-filter" className="col-span-3 text-atlas-muted">
            Type:
          </label>
          <div className="relative col-span-9">
            <select
              id="quiz-type-filter"
              value={categoryFilter}
              onChange={(e) => onChangeCategoryFilter(e.target.value as QuizCategoryFilter)}
              style={{ WebkitAppearance: 'none', appearance: 'none' }}
              className="w-full rounded-md border border-atlas-border bg-atlas-panel pl-2.5 pr-7 py-1.5 text-xs font-medium text-atlas-ink focus:border-atlas-ochre focus:outline-none cursor-pointer"
            >
              <option value="all">All structures</option>
              <option value="muscle">Muscles</option>
              <option value="nerve">Nerves</option>
              <option value="vessel">Arteries &amp; veins</option>
              <option value="bone">Bones</option>
              <option value="lymph">Lymph nodes</option>
              <option value="organ">Organs</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-atlas-muted"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {!question ? (
        <div className="rounded-lg border border-atlas-border bg-atlas-panelSoft/70 p-4 space-y-2 text-xs text-atlas-muted">
          <div className="font-semibold text-atlas-ink">No matching questions</div>
          <p className="leading-relaxed">
            No questions match the current region, mode, and structure type filters. Try setting Type to &ldquo;All structures&rdquo; or Mode to &ldquo;All modes&rdquo;.
          </p>
        </div>
      ) : (
        <>
          {/* Progress header */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium text-atlas-muted">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="rounded-full border border-atlas-border bg-atlas-panelSoft px-2 py-0.5 text-xs font-medium text-atlas-ink">
                {REGION_LABEL_MAP.get(question.region) ?? question.region}
              </span>
            </div>
            <div className="font-mono text-atlas-muted">
              Score {score.correct}/{score.total}
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-atlas-panelSoft overflow-hidden">
            <div
              className="h-full bg-atlas-teal transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>

          {/* Question Prompt */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-atlas-teal">
              {MODE_LABELS[question.kind].badge} · {MODE_LABELS[question.kind].instruction}
            </div>
            <h2 className="text-lg font-serif font-semibold text-atlas-ink leading-snug">
              {question.prompt}
            </h2>
            {question.clinicalContext && (
              <p className="text-xs text-atlas-muted leading-relaxed bg-atlas-panelSoft/60 border border-atlas-border rounded-md p-2.5">
                {question.clinicalContext}
              </p>
            )}
          </div>

          {/* Mode-specific Answer Input (when unanswered) */}
          {!attempt && (
            <>
              {question.kind === 'find_it' && (
                <div className="rounded-lg border border-dashed border-atlas-border p-3 text-xs text-atlas-muted">
                  Rotate or zoom freely, then <strong className="text-atlas-ink">click or tap</strong> the matching structure on the 3D body to answer. (Hover labels are hidden while answering.)
                </div>
              )}

              {question.kind === 'name_it' && (
                <div className="space-y-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSubmitSpot();
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={spotInput}
                      onChange={(e) => setSpotInput(e.target.value)}
                      placeholder="Type structure name (e.g. biceps, aorta, pancreas)…"
                      aria-label="Structure name answer"
                      className="flex-1 rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-xs text-atlas-ink"
                    />
                    <button
                      type="submit"
                      disabled={!spotInput.trim()}
                      className="inline-flex items-center gap-1 rounded-md bg-atlas-teal px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 hover:opacity-90"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Check
                    </button>
                  </form>

                  {spotSuggestions.length > 0 && (
                    <div className="rounded-md border border-atlas-border bg-atlas-panel divide-y divide-atlas-border/60 shadow-sm">
                      {spotSuggestions.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => handleSubmitSpot(rec.name)}
                          className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-atlas-panelSoft flex items-center justify-between"
                        >
                          <span className="font-medium text-atlas-ink">{rec.name}</span>
                          <span className="text-atlas-muted">{rec.type}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(question.kind === 'link_it' || question.kind === 'clinical') && question.choices && (
                <div className="space-y-1.5">
                  {question.choices.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSubmitAnswer(ch.correct, ch.label)}
                      className="w-full text-left rounded-md border border-atlas-border bg-atlas-panel px-3 py-2 text-xs hover:border-atlas-teal hover:bg-atlas-panelSoft/70 transition-colors"
                    >
                      <div className="font-medium text-atlas-ink">{ch.label}</div>
                      {ch.sublabel && (
                        <div className="text-atlas-muted mt-0.5">{ch.sublabel}</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Result Feedback */}
          {attempt && (
            <div
              className={`rounded-lg border p-3.5 space-y-2.5 text-xs ${
                attempt.correct
                  ? 'border-teal-300 bg-teal-50/80 text-teal-950'
                  : 'border-rose-300 bg-rose-50/80 text-rose-950'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                {attempt.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-atlas-teal shrink-0" />
                    <span>Correct — {stripSide(attempt.submittedLabel)}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-atlas-artery shrink-0" />
                    <span>
                      Not quite ({stripSide(attempt.submittedLabel)})
                    </span>
                  </>
                )}
              </div>

              <p className="leading-relaxed">{question.explanation}</p>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-atlas-muted">Inspect in Facts:</span>
                {question.highlightIds.map((id) => {
                  const rec = getStructureById(id);
                  if (!rec) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onInspectStructure(id)}
                      className="rounded border border-atlas-border bg-atlas-panel px-2 py-0.5 font-medium text-atlas-ochreLink hover:text-atlas-ink"
                    >
                      {rec.name}
                    </button>
                  );
                })}
              </div>

              <div className="text-atlas-muted pt-1 border-t border-atlas-border/60">
                Source: {question.source}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onNextQuestion}
                  className="inline-flex items-center gap-1 rounded-md bg-atlas-teal px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  <span>
                    {currentIndex + 1 < questions.length ? 'Next question' : 'Restart set'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onResetQuiz}
                  className="inline-flex items-center gap-1 rounded-md border border-atlas-border bg-atlas-panel px-2.5 py-1.5 text-xs font-medium text-atlas-ink hover:border-atlas-ochre"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
