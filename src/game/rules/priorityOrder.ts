export interface PriorityEvaluationResult {
  passed: boolean;
  expected: string[];
  actual: string[];
}

/**
 * Checks whether the player clicked the cars in the exact order shown in the booklet (pages 26-27).
 */
export function evaluatePriorityOrder(
  expected: string[],
  actual: string[]
): PriorityEvaluationResult {
  const passed =
    expected.length === actual.length &&
    expected.every((item, idx) => item === actual[idx]);

  return { passed, expected, actual };
}
