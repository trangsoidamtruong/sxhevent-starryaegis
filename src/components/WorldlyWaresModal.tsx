import React from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { PlayerProgress } from '../game/types';

export interface WareItem {
  id: string;
  name: string;
  description: string;
  cost: number;
}

export const WORLDLY_WARES_ITEMS: WareItem[] = [
  {
    id: 'ware-dewdrop',
    name: 'Dewdrop Vial',
    description: 'A crystal phial holding morning mist from the Whispering Shallows.',
    cost: 60,
  },
  {
    id: 'ware-circlet',
    name: 'Silverleaf Circlet',
    description: 'Woven silver twigs brushed with emerald forest light.',
    cost: 120,
  },
  {
    id: 'ware-lantern',
    name: 'Pavilion Lantern',
    description: 'A miniature starlight beacon modeled after the Crystal Pavilion.',
    cost: 200,
  },
  {
    id: 'ware-aegis',
    name: 'Starry Aegis Charm',
    description: 'An heirloom talisman sealed with gentle keeping.',
    cost: 320,
  },
];

interface WorldlyWaresModalProps {
  open: boolean;
  progress: PlayerProgress;
  onClose: () => void;
  onRedeem: (item: WareItem) => void;
}

export const WorldlyWaresModal: React.FC<WorldlyWaresModalProps> = ({
  open,
  progress,
  onClose,
  onRedeem,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="worldly-wares-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-teal-200/20 bg-[#081a28]/95 p-6 text-slate-100 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Worldly Wares"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200/15 bg-slate-900/70 text-slate-300 transition-colors hover:border-teal-300/40 hover:text-white focus-visible:outline-2 focus-visible:outline-teal-300"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-12">
          <h2
            id="worldly-wares-title"
            className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-wide text-teal-50"
          >
            Worldly Wares
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300 font-[family-name:var(--font-mono)] tabular-nums">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Available Shards: {progress.shards}</span>
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {WORLDLY_WARES_ITEMS.map((item) => {
            const owned = progress.unlockedWares.includes(item.id);
            const canAfford = progress.shards >= item.cost;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-teal-200/15 bg-[#0c2133]/85 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-teal-50">
                    {item.name}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {item.description}
                  </p>
                </div>

                {owned ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-300 whitespace-nowrap">
                    <Check className="h-4 w-4" />
                    <span>Owned</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onRedeem(item)}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      canAfford
                        ? 'bg-teal-400 text-slate-950 hover:bg-teal-300'
                        : 'cursor-not-allowed border border-slate-700 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {item.cost}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-xs text-slate-400">
          Clear stages in Lightbound Path to earn Starlight Shards.
        </p>
      </div>
    </div>
  );
};
