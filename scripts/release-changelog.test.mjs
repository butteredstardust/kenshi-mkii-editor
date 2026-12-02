import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ReleaseError, commitList, release } from './release-changelog.mjs'

const BASE = `# Changelog

Intro.

## [Unreleased]

### Fixed
- A thing.

## [0.10.7] - 2026-12-02

- Older.

[0.10.7]: https://github.com/butteredstardust/kenshi-mkii-editor/releases/tag/v0.10.7
`

const options = { version: '0.10.8', date: '2026-12-03', fallback: () => '' }

test('moves the Unreleased body under the new version and keeps an empty Unreleased', () => {
  const { changelog, notes } = release(BASE, options)
  assert.equal(notes, '### Fixed\n- A thing.\n')
  assert.match(changelog, /## \[Unreleased\]\n\n## \[0\.10\.8\] - 2026-12-03\n\n### Fixed\n- A thing\.\n\n## \[0\.10\.7\]/)
})

test('adds the version link above older version links', () => {
  const { changelog } = release(BASE, options)
  assert.ok(
    changelog.endsWith(
      '[0.10.8]: https://github.com/butteredstardust/kenshi-mkii-editor/releases/tag/v0.10.8\n' +
        '[0.10.7]: https://github.com/butteredstardust/kenshi-mkii-editor/releases/tag/v0.10.7\n',
    ),
  )
})

test('starts a link block when there is none', () => {
  const { changelog } = release('# Changelog\n\n## [Unreleased]\n\n- New.\n', options)
  assert.ok(changelog.endsWith('- New.\n\n[0.10.8]: https://github.com/butteredstardust/kenshi-mkii-editor/releases/tag/v0.10.8\n'))
})

test('uses the fallback when Unreleased is empty', () => {
  const empty = BASE.replace('### Fixed\n- A thing.\n', '')
  const { changelog, notes } = release(empty, { ...options, fallback: () => '- From git.' })
  assert.equal(notes, '- From git.\n')
  assert.match(changelog, /## \[0\.10\.8\] - 2026-12-03\n\n- From git\.\n/)
})

test('uses a plain line when Unreleased and the fallback are empty', () => {
  const empty = BASE.replace('### Fixed\n- A thing.\n', '')
  assert.equal(release(empty, options).notes, 'Kenshi MKII Editor 0.10.8\n')
})

test('reads CRLF line endings', () => {
  assert.equal(release(BASE.replace(/\n/g, '\r\n'), options).notes, '### Fixed\n- A thing.\n')
})

test('refuses an existing version, a bad version and two Unreleased headings', () => {
  assert.throws(() => release(BASE, { ...options, version: '0.10.7' }), ReleaseError)
  assert.throws(() => release(BASE, { ...options, version: 'v0.10.8' }), ReleaseError)
  assert.throws(() => release(`${BASE}\n## [Unreleased]\n`, options), ReleaseError)
})

test('commitList drops release commits and the skip-ci marker', () => {
  assert.equal(
    commitList(['fix: a [skip ci]', 'Release v0.10.7 [skip ci]', '', 'feat: b']),
    '- fix: a\n- feat: b',
  )
})
