export type ProgressionInput = {
  level: number;
  stage: number;
  stageOrders: number;
  stageGoal: number;
  stagesPerLevel: number;
  unlocked: boolean;
};

export type ProgressionResult = {
  stageOrders: number;
  stage: number;
  level: number;
  doneStage: boolean;
  doneLevel: boolean;
  trialFinished: boolean;
};

export function getProgressAfterUnlock(
  current: Pick<ProgressionInput, "level" | "stage" | "stageOrders">,
  trialCompleted: boolean,
  hasSavedProgress: boolean,
): Pick<ProgressionInput, "level" | "stage" | "stageOrders"> {
  if (hasSavedProgress || !trialCompleted) return current;
  return { ...current, level: 1, stage: 2, stageOrders: 0 };
}

export function getNextProgression(input: ProgressionInput): ProgressionResult {
  const nextProgress = input.stageOrders + 1;
  const doneStage = nextProgress >= input.stageGoal;
  const doneLevel = doneStage && input.stage >= input.stagesPerLevel;
  const trialFinished = doneStage && !input.unlocked && input.level === 1 && input.stage === 1;
  return {
    stageOrders: doneStage ? 0 : nextProgress,
    stage: trialFinished ? 1 : doneStage ? (doneLevel ? 1 : input.stage + 1) : input.stage,
    level: trialFinished ? 1 : doneLevel ? input.level + 1 : input.level,
    doneStage,
    doneLevel,
    trialFinished,
  };
}
