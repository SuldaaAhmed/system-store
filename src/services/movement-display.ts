const link = { select: { id: true, reference: true } } as const;
export const correctionLinks = { originalCorrection: link, reversalCorrection: link, replacementCorrection: link };

type Link = { id: string; reference: string } | null;
export function describeMovement<T extends {
  originalCorrection: Link; reversalCorrection: Link; replacementCorrection: Link;
  referenceId: string; note: string | null;
}>(row: T) {
  const correction = row.originalCorrection ?? row.reversalCorrection ?? row.replacementCorrection;
  const label = row.originalCorrection ? "Original issue (reversed)" :
    row.reversalCorrection ? "Issue reversal" : "Corrected issue";
  return {
    ...row,
    displayReference: correction?.reference ?? row.referenceId,
    displayNote: correction ? [label, row.note].filter(Boolean).join(" - ") : row.note,
  };
}
