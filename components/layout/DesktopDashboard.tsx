'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { TopBar } from './TopBar';
import { RuleOf3Row } from '@/components/tasks/RuleOf3Row';
import { TaskList } from '@/components/tasks/TaskList';
import { TaskEditor } from '@/components/tasks/TaskEditor';
import { CompletionPrompt } from '@/components/tasks/CompletionPrompt';
import { HabitsSection } from '@/components/tasks/HabitsSection';
import { HabitTemplatesEditor } from '@/components/tasks/HabitTemplatesEditor';
import { NotepadArchiveModal } from '@/components/notepad/NotepadArchiveModal';
import { ConfirmDialog } from '@/components/system/modals/ConfirmDialog';
import { ProgressCard } from '@/components/stats/ProgressCard';
import { StatsCard } from '@/components/stats/StatsCard';
import { StatsActionRow } from '@/components/stats/StatsActionRow';
import { FlowerCard } from '@/components/sunflower/FlowerCard';
import { ScratchModal } from '@/components/notepad/ScratchModal';
import { MoveTaskDialog } from '@/components/system/modals/MoveTaskDialog';
import { TimerProvider } from '@/components/timer/TimerProvider';
import { BootProvider } from '@/components/system/providers/BootProvider';
import { DndProvider } from '@/components/dnd/DndProvider';
import { CommandPalette } from '@/components/system/modals/CommandPalette';
import { TaskSearchModal } from '@/components/system/modals/TaskSearchModal';
import { SettingsModal } from '@/components/system/modals/SettingsModal';
import { LogbookModal } from '@/components/system/modals/LogbookModal';
import { BreakTimerDialog } from '@/components/system/modals/BreakTimerDialog';
import { FocusTimerDialog } from '@/components/system/modals/FocusTimerDialog';
import { JournalDialog } from '@/components/system/modals/JournalDialog';
import { QuotePromptDialog } from '@/components/system/modals/QuotePromptDialog';
import { FinancesModal } from '@/components/system/modals/FinancesModal';
import { ShortcutsListener } from '@/components/system/providers/ShortcutsListener';
import { Footer } from '@/components/layout/Footer';
import { PrintHeader } from '@/components/layout/PrintHeader';
import { RangeView } from '@/components/range/RangeView';
import { ArchiveView } from '@/components/archive/ArchiveView';
import { DayLabelFilter } from '@/components/labels/DayLabelFilter';
import { ManageLabelsModal } from '@/components/labels/ManageLabelsModal';
import { QuotesManagerModal } from '@/components/system/modals/QuotesManagerModal';
import { useEnsureHabitInstances } from '@/lib/hooks/useEnsureHabitInstances';
import { useFlowerState } from '@/lib/hooks/useFlowerState';
import { useUiStore } from '@/lib/store/useUiStore';
import { getDb } from '@/lib/idb/db';
import { todayKey } from '@/lib/time/dayKey';

interface DesktopDashboardProps {
  userId: string;
}

export function DesktopDashboard({ userId }: DesktopDashboardProps) {
  const currentDayKey = useUiStore((s) => s.currentDayKey);
  const view = useUiStore((s) => s.view);

  useEnsureHabitInstances(currentDayKey, userId);

  const settings = useLiveQuery(() => getDb().settings.get(userId), [userId]);
  const deficitSeconds = settings?.deficit_seconds ?? 0;
  // v2.5 max-width: null → default 1500 px, 0 → no cap (Full width),
  // otherwise one of the four numeric presets.
  const widthSetting = settings?.ui_max_width_px ?? null;
  const mainMaxWidth: number | string =
    widthSetting === 0 ? 'none' : (widthSetting ?? 1500);
  // Sunflower is locked to TODAY — its state and quote shouldn't shift when
  // the user is browsing a past or future day.
  const today = todayKey();
  const flowerState = useFlowerState(today, deficitSeconds);

  return (
    <div className="min-h-screen col">
      <BootProvider userId={userId} />
      <TimerProvider />
      <ShortcutsListener userId={userId} />

      <DndProvider>
        <main
          className="flex-1"
          style={{
            maxWidth: mainMaxWidth,
            margin: '0 auto',
            width: '100%',
            padding: '36px 44px',
          }}
        >
          <PrintHeader />

          {view !== 'archive' && <TopBar userId={userId} />}

          {view === 'today' && (
            <div
              className="v2-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 480px',
                gap: 36,
                marginTop: 28,
              }}
            >
              <div className="col" style={{ gap: 28, minWidth: 0 }}>
                <ProgressCard dayKey={currentDayKey} deficitSeconds={deficitSeconds} />

                <RuleOf3Row dayKey={currentDayKey} />

                <div className="col" style={{ gap: 10 }}>
                  <DayLabelFilter userId={userId} />
                  <TaskList dayKey={currentDayKey} showAddRow />
                </div>

                <HabitsSection dayKey={currentDayKey} />

                <Footer />
              </div>

              <div className="col" style={{ gap: 28, width: 480 }}>
                <FlowerCard state={flowerState} dayKey={today} userId={userId} />
                <StatsActionRow userId={userId} />
                <StatsCard
                  userId={userId}
                  dayKey={today}
                  deficitSeconds={deficitSeconds}
                />
              </div>
            </div>
          )}

          {view === 'range' && (
            <div className="col" style={{ gap: 24, marginTop: 28 }}>
              <RangeView userId={userId} />
              <Footer />
            </div>
          )}

          {view === 'archive' && <ArchiveView userId={userId} />}
        </main>
      </DndProvider>

      <TaskEditor userId={userId} />
      <HabitTemplatesEditor userId={userId} />
      <CompletionPrompt />
      <NotepadArchiveModal userId={userId} />
      <ScratchModal dayKey={currentDayKey} userId={userId} />
      <MoveTaskDialog />
      <ConfirmDialog />
      <CommandPalette userId={userId} />
      <TaskSearchModal userId={userId} />
      <SettingsModal userId={userId} />
      <LogbookModal userId={userId} />
      <FinancesModal userId={userId} />
      <BreakTimerDialog userId={userId} />
      <FocusTimerDialog />
      <JournalDialog />
      <QuotePromptDialog />
      <ManageLabelsModal userId={userId} />
      <QuotesManagerModal />
    </div>
  );
}
