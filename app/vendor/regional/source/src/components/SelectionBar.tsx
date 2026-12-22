import React from 'react';
import { CopyPlus, X } from 'lucide-react';
import { getSelectionLabel } from '../lib/anatomyGraph';
import type { SelectedItem } from '../types/anatomy';

interface SelectionBarProps {
  selection: SelectedItem[];
  selectSeveral: boolean;
  onToggleSelectSeveral: () => void;
  onActivate: (item: SelectedItem) => void;
  onRemove: (item: SelectedItem) => void;
}

/** Starts a group without a keyboard, and lists the group once there is one. */
export const SelectionBar: React.FC<SelectionBarProps> = ({
  selection,
  selectSeveral,
  onToggleSelectSeveral,
  onActivate,
  onRemove,
}) => {
  const isGroup = selection.length > 1;

  return (
    <div
      className={
        isGroup || selectSeveral
          ? 'rounded-lg border border-atlas-border bg-atlas-panelSoft/70 p-2.5 space-y-2'
          : ''
      }
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        {(isGroup || selectSeveral) && (
          <span className="font-medium text-atlas-ink" aria-live="polite">
            {selection.length} selected
          </span>
        )}
        <button
          type="button"
          onClick={onToggleSelectSeveral}
          aria-pressed={selectSeveral}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-medium transition-colors ${
            selectSeveral
              ? 'border-atlas-ochre bg-amber-50 text-atlas-ink'
              : 'border-atlas-border bg-atlas-panel text-atlas-ink hover:border-atlas-ochre'
          }`}
        >
          <CopyPlus className="w-3.5 h-3.5 text-atlas-ochre" />
          {selectSeveral ? 'Done selecting' : 'Select several'}
        </button>
      </div>

      {selectSeveral && (
        <p className="text-xs text-atlas-muted">Tap structures on the body to add or remove them.</p>
      )}

      {isGroup && (
        <ul className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto atlas-scroll">
          {selection.map((item, i) => {
            const label = getSelectionLabel(item);
            const isActive = i === selection.length - 1;
            return (
              <li
                key={`${item.kind}-${item.kind === 'structure' ? item.id : item.name}`}
                className={`inline-flex items-center max-w-full rounded-md border bg-atlas-panel text-xs ${
                  isActive ? 'border-atlas-ochre' : 'border-atlas-border'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onActivate(item)}
                  aria-current={isActive ? 'true' : undefined}
                  className="truncate pl-2 py-1.5 font-medium text-atlas-ink hover:text-atlas-ochreLink"
                >
                  {label}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  aria-label={`Remove ${label} from selection`}
                  className="shrink-0 px-2 py-2 text-atlas-muted hover:text-atlas-ink"
                >
                  <X className="w-3 h-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
