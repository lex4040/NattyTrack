export type WeightUnit = 'kg' | 'lb';

export type EquipmentTag =
  | 'Dumbbells'
  | 'Barbell'
  | 'Bench'
  | 'Light Kettlebell'
  | 'Bodyweight';

export interface ExecutionSteps {
  eccentricTempo: string;
  stretchCue: string;
  safetyNote: string;
}

export interface ExerciseDefinition {
  id: string;
  name: string;
  svgPath: string;
  targetMuscle: string;
  equipment: EquipmentTag[];
  cue: string;
  executionSteps: ExecutionSteps;
  isBodyweight?: boolean;
  isPerLeg?: boolean;
}

export interface ProgramExerciseSlot {
  slotId: string;
  exerciseId: string;
  altExerciseId?: string;
  sets: number;
  repMin: number;
  repMax: number;
  repDisplay: string;
  rir: string;
  restSeconds: number;
  cueOverride?: string;
  lengthenedPartials?: string;
}

export interface RecoveryMobilityItem {
  id: string;
  label: string;
  detail: string;
  svgPath?: string;
}

export interface WorkoutDay {
  dayIndex: number; // 1 = Monday ... 7 = Sunday
  shortDay: string;
  fullDay: string;
  title: string;
  subtitle: string;
  type: 'workout' | 'rest';
  estimatedMinutes?: number;
  muscles: string[];
  exercises: ProgramExerciseSlot[];
  recoveryDefaults?: {
    stepGoalLabel: string;
    stepGoalMin: number;
    stepGoalMax: number;
    mobilityTasks: RecoveryMobilityItem[];
    hasSleepJournal?: boolean;
  };
}

export interface LoggedSet {
  setNumber: number;
  weightKg: number | null; // stored canonically in kg
  reps: number | null;
  rir: string;
  completed: boolean;
  isPartialSet?: boolean;
}

export interface LoggedExercise {
  slotId: string;
  exerciseId: string;
  sets: LoggedSet[];
}

export interface ActiveWorkoutDraft {
  dayIndex: number;
  startedAt: number; // epoch ms (initial creation)
  accumulatedSeconds: number; // elapsed seconds accrued before current running span
  timerRunning: boolean;
  lastResumedAt: number | null; // epoch ms when timer was last started/resumed
  deloadActive: boolean;
  exercises: LoggedExercise[];
}

export interface CompletedSession {
  id: string;
  dayIndex: number;
  dayTitle: string;
  dateISO: string; // YYYY-MM-DD local
  startedAt: number;
  completedAt: number;
  durationSeconds: number;
  deloadSession: boolean;
  totalVolumeKg: number;
  completedSets: number;
  exercises: LoggedExercise[];
}

export interface RecoveryDayLog {
  dateISO: string;
  dayIndex: number; // 3 or 7
  stepsCount: number;
  stepsDone: boolean;
  completedMobilityIds: string[];
  sleepHours?: number;
  sleepQuality?: 'great' | 'good' | 'fair' | 'poor';
  recoveryNote?: string;
}

export interface AppSettings {
  unit: WeightUnit;
  deloadWeek: boolean;
  soundEnabled: boolean;
  bodyweightKg: number;
  proteinMultiplier: number; // 1.6 - 2.2 g/kg
  mealsPerDay: number;
}

export interface NattyTrackState {
  version: number;
  settings: AppSettings;
  exerciseSwaps: Record<string, string>; // slotId -> swapped exerciseId
  exerciseNotes: Record<string, string>; // exerciseId -> persistent setup note
  history: CompletedSession[];
  activeDrafts: Record<number, ActiveWorkoutDraft>; // dayIndex -> in-progress workout draft
  recoveryLogs: Record<string, RecoveryDayLog>; // `${dateISO}_day${dayIndex}` -> log
}

export interface PRRecord {
  exerciseId: string;
  exerciseName: string;
  type: 'weight' | 'e1rm';
  newValueKg: number;
  previousValueKg: number;
}

export interface SessionSummaryData {
  session: CompletedSession;
  newPRs: PRRecord[];
  progressionUnlocked: { exerciseId: string; exerciseName: string; repMax: number }[];
}
