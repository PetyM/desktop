import assert from 'node:assert'
import { existsSync } from 'fs'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { describe, it, type TestContext } from 'node:test'
import { Repository } from '../../../src/models/repository'
import { isWorktreeSafeToForceRemove } from '../../../src/lib/git/worktree'
import { rawGit, seed } from '../../helpers/assisted-commit'
import { createAssistedCommitRunHarness } from '../../helpers/assisted-commit-run'
import { createTempDirectory } from '../../helpers/temp'

async function setupWorktree(t: TestContext) {
  const previousProtocols = process.env.GIT_ALLOW_PROTOCOL
  process.env.GIT_ALLOW_PROTOCOL = 'file'
  t.after(() => {
    if (previousProtocols === undefined) {
      delete process.env.GIT_ALLOW_PROTOCOL
    } else {
      process.env.GIT_ALLOW_PROTOCOL = previousProtocols
    }
  })

  const library = await seed(t, { file: 'library\n' })
  const source = await seed(t, { file: 'source\n' })
  await rawGit(source, ['submodule', 'add', '--', library.path, 'lib'])
  await rawGit(source, ['commit', '-m', 'Add submodule'])

  const h = await createAssistedCommitRunHarness(t)
  t.mock.method(h.appStore, '_selectRepository', async () => null)
  const repository = await h.register(source)
  const path = join(await createTempDirectory(t), 'linked')
  await h.appStore._addWorktreeAndSwitch(repository, path, {
    createBranch: 'linked',
  })
  const submodule = new Repository(join(path, 'lib'), -1, null, false)

  return { h, path, submodule, mainPath: source.path }
}

describe('worktrees containing submodules', () => {
  it('initializes the submodules of a new worktree', async t => {
    const { submodule } = await setupWorktree(t)
    assert.ok(existsSync(join(submodule.path, 'file')))
  })

  it('deletes a clean worktree and forgets its submodules', async t => {
    const { h, path, submodule, mainPath } = await setupWorktree(t)
    const repositoriesStore = h.appStore['repositoriesStore']
    await h.appStore._addRepositories([submodule.path])
    const worktree = (await repositoriesStore.getAll()).find(
      r => r.path === path
    )
    assert.ok(worktree)

    await h.appStore._deleteWorktree(worktree, path)

    assert.strictEqual(existsSync(path), false)
    assert.deepStrictEqual(
      (await repositoriesStore.getAll()).map(r => r.path),
      [mainPath]
    )
  })

  it('is not safe to remove with uncommitted changes in a submodule', async t => {
    const { path, submodule } = await setupWorktree(t)
    assert.strictEqual(await isWorktreeSafeToForceRemove(path), true)
    await writeFile(join(submodule.path, 'file'), 'changed\n')
    assert.strictEqual(await isWorktreeSafeToForceRemove(path), false)
  })

  it('is not safe to remove with unpublished submodule commits', async t => {
    const { path, submodule } = await setupWorktree(t)
    await rawGit(submodule, ['checkout', '-b', 'unpublished'])
    await rawGit(submodule, ['commit', '--allow-empty', '-m', 'Unpublished'])
    await rawGit(submodule, ['checkout', '--detach', 'HEAD~1'])
    assert.strictEqual(await isWorktreeSafeToForceRemove(path), false)
  })

  it('is not safe to remove with stashed submodule changes', async t => {
    const { path, submodule } = await setupWorktree(t)
    await writeFile(join(submodule.path, 'file'), 'changed\n')
    await rawGit(submodule, ['stash'])
    assert.strictEqual(await isWorktreeSafeToForceRemove(path), false)
  })
})
