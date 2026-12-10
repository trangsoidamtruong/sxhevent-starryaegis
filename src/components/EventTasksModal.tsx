import React from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { CAMPAIGN_LEVELS } from '../game/levels';
import { PlayerProgress } from '../game/types';

export interface EventTaskDef {
  id: string;
  title: string;
  description: string;
  reward: number;
  getProgress: (p: PlayerProgress) => { current: number; target: number };
}

export const EVENT_TASKS: EventTaskDef[] = [
  {
    id: 'task-first-path',
    title: 'First Light',
    description: 'Complete Stage 1 in Lightbound Path.',
    reward: 50,
    getProgress: (p) => ({
      current: p.stages['stage-1']?.completed ? 1 : 0,
      target: 1,
    }),
  },
  {
    id: 'task-six-stars',
    title: 'Starlight Collector',
    description: 'Earn 6 total Stars across Lightbound Path stages.',
    reward: 80,
    getProgress: (p) => ({
      current: Math.min(
        6,
        Object.values(p.stages).reduce((sum, s) => sum + s.stars, 0)
      ),
      target: 6,
    }),
  },
  {
    id: 'task-all-paths',
    title: 'Pavilion Explorer',
    description: 'Illuminate all 5 stages in Lightbound Path.',
    reward: 150,
    getProgress: (p) => ({
      current: CAMPAIGN_LEVELS.filter((lvl) => p.stages[lvl.id]?.completed).length,
      target: CAMPAIGN_LEVELS.length,
    }),
  },
  {
    id: 'task-first-ware',
    title: 'Gentle Keepsake',
    description: 'Redeem any keepsake in Worldly Wares.',
    reward: 60,
    getProgress: (p) => ({
      current: Math.min(1, p.unlockedWares.length),
      target: 1,
    }),
  },
];

interface EventTasksModalProps {
  open: boolean;
  progress: PlayerProgress;
  onClose: () => void;
  onClaimTask: (task: EventTaskDef) => void;
}

export const EventTasksModal: React.FC<EventTasksModalProps> = ({
  open,
  progress,
  onClose,
  onClaimTask,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-tasks-title"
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
          aria-label="Close Event Tasks"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200/15 bg-slate-900/70 text-slate-300 transition-colors hover:border-teal-300/40 hover:text-white focus-visible:outline-2 focus-visible:outline-teal-300"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-12">
          <h2
            id="event-tasks-title"
            className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-wide text-teal-50"
          >
            Event Tasks
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Complete challenges in Lightbound Path to claim bonus Starlight Shards.
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {EVENT_TASKS.map((task) => {
            const { current, target } = task.getProgress(progress);
            const ready = current >= target;
            const claimed = progress.claimedTasks.includes(task.id);

            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-teal-200/15 bg-[#0c2133]/85 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-teal-50">
                    <span>{task.title}</span>
                    <span className="text-xs font-normal text-slate-400 font-[family-name:var(--font-mono)] tabular-nums">
                      {current}/{target}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {task.description}
                  </p>
                </div>

                {claimed ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-300 whitespace-nowrap">
                    <Check className="h-4 w-4" />
                    <span>Claimed</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimTask(task)}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      ready
                        ? 'bg-amber-300 text-slate-950 hover:bg-amber-200'
                        : 'cursor-not-allowed border border-slate-700 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      +{task.reward}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
