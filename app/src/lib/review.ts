import { IBranchesState, IChangesState } from './app-state'
import { TipState } from '../models/tip'

export type ReviewView = 'changes' | 'pull-request' | 'history'

export function getReviewView(
  changesState: IChangesState,
  branchesState: IBranchesState
): ReviewView {
  const { tip, defaultBranch } = branchesState
  if (changesState.workingDirectory.files.length > 0) {
    return 'changes'
  }
  return tip.kind === TipState.Valid &&
    defaultBranch !== null &&
    tip.branch.name !== defaultBranch.name
    ? 'pull-request'
    : 'history'
}

export const getAdjacentReviewIndex = (
  index: number,
  offset: 1 | -1,
  length: number
) => (index === -1 ? 0 : (index + offset + length) % length)
