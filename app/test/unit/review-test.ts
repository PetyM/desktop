import { describe, it } from 'node:test'
import assert from 'node:assert'
import { getAdjacentReviewIndex, getReviewView } from '../../src/lib/review'
import { IBranchesState, IChangesState } from '../../src/lib/app-state'
import { Branch, BranchType } from '../../src/models/branch'
import {
  AppFileStatusKind,
  WorkingDirectoryFileChange,
  WorkingDirectoryStatus,
} from '../../src/models/status'
import { DiffSelection, DiffSelectionType } from '../../src/models/diff'
import { Tip, TipState } from '../../src/models/tip'

describe('getReviewView', () => {
  const branchTip = { sha: '300acef' }
  const branch = (name: string) =>
    new Branch(name, null, branchTip, BranchType.Local, `refs/heads/${name}`)
  const main = branch('main')
  const feature = branch('feature')

  const changes = (dirty: boolean) =>
    ({
      workingDirectory: WorkingDirectoryStatus.fromFiles(
        dirty
          ? [
              new WorkingDirectoryFileChange(
                'a.txt',
                { kind: AppFileStatusKind.Modified },
                DiffSelection.fromInitialSelection(DiffSelectionType.All)
              ),
            ]
          : []
      ),
    } as IChangesState)

  const branches = (tip: Tip, defaultBranch: Branch | null = main) =>
    ({ tip, defaultBranch } as IBranchesState)

  const onBranch = (b: Branch): Tip => ({ kind: TipState.Valid, branch: b })

  it('shows the changes when there are uncommitted changes', () => {
    assert.equal(
      getReviewView(changes(true), branches(onBranch(main))),
      'changes'
    )
    assert.equal(
      getReviewView(changes(true), branches(onBranch(feature))),
      'changes'
    )
  })

  it('previews a pull request for a clean non-default branch', () => {
    assert.equal(
      getReviewView(changes(false), branches(onBranch(feature))),
      'pull-request'
    )
  })

  it('shows the history otherwise', () => {
    const clean = changes(false)
    assert.equal(getReviewView(clean, branches(onBranch(main))), 'history')
    assert.equal(
      getReviewView(
        clean,
        branches({ kind: TipState.Detached, currentSha: '300acef' })
      ),
      'history'
    )
    assert.equal(
      getReviewView(
        clean,
        branches({ kind: TipState.Unborn, ref: 'refs/heads/main' })
      ),
      'history'
    )
    assert.equal(
      getReviewView(clean, branches(onBranch(feature), null)),
      'history'
    )
  })
})

describe('getAdjacentReviewIndex', () => {
  it('wraps around in both directions', () => {
    assert.equal(getAdjacentReviewIndex(0, 1, 3), 1)
    assert.equal(getAdjacentReviewIndex(2, 1, 3), 0)
    assert.equal(getAdjacentReviewIndex(1, -1, 3), 0)
    assert.equal(getAdjacentReviewIndex(0, -1, 3), 2)
  })

  it('starts at the first repository when none of them is selected', () => {
    assert.equal(getAdjacentReviewIndex(-1, 1, 3), 0)
    assert.equal(getAdjacentReviewIndex(-1, -1, 3), 0)
  })
})
