/**
 * Turns the `## [Unreleased]` section of CHANGELOG.md into the section of a new version, and
 * writes that section to a file the release workflow uses as the GitHub release body.
 *
 * WARNING: rewrites CHANGELOG.md in place unless `--dry-run` is given. Run it in a clean checkout.
 *
 *   node scripts/release-changelog.mjs --version 0.4.1 --since v0.4.0 --notes notes.md
 *   node scripts/release-changelog.mjs --version 0.4.1 --since v0.4.0 --notes notes.md --dry-run
 *
 * An empty `## [Unreleased]` section still produces notes: the subjects of the commits since the
 * `--since` tag fill the version section, so a release never ships the default body.
 * An empty `## [Unreleased]` heading stays above the new version section.
 *
 * scripts/release-changelog.test.mjs tests this file.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPOSITORY = 'https://github.com/butteredstardust/kenshi-mkii-editor'
const UNRELEASED = '## [Unreleased]'
const LINK = /^\[([^\]]+)\]: \S+$/

export class ReleaseError extends Error {}

/** The body of the `## [Unreleased]` section, trimmed. */
export function unreleasedBody(changelog) {
  const lines = changelog.split('\n')
  const headings = lines.filter((line) => line.trim() === UNRELEASED)
  if (headings.length !== 1) {
    throw new ReleaseError(`CHANGELOG.md needs exactly one \`${UNRELEASED}\` heading`)
  }
  const start = lines.findIndex((line) => line.trim() === UNRELEASED) + 1
  let end = start
  while (end < lines.length && !lines[end].startsWith('## [') && !LINK.test(lines[end])) end++
  return { start, end, body: lines.slice(start, end).join('\n').trim() }
}

/** Commit subjects as a Markdown list. Release commits and bot noise are left out. */
export function commitList(subjects) {
  return subjects
    .map((subject) => subject.trim())
    .filter((subject) => subject && !/^Release v\d/.test(subject))
    .map((subject) => `- ${subject.replace(/\s*\[skip ci\]\s*/gi, ' ').trim()}`)
    .join('\n')
}

/**
 * The new CHANGELOG.md text and the release notes.
 * `fallback()` returns the notes to use when the Unreleased section is empty.
 */
export function release(changelog, { version, date, fallback }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new ReleaseError(`"${version}" is not X.Y.Z`)
  const escaped = version.replace(/\./g, '\\.')
  if (new RegExp(`^## \\[${escaped}\\]`, 'm').test(changelog)) {
    throw new ReleaseError(`CHANGELOG.md already has a [${version}] section`)
  }

  const text = changelog.replace(/\r\n/g, '\n')
  const { start, end, body } = unreleasedBody(text)
  const notes = body || fallback() || `Kenshi MKII Editor ${version}`

  const lines = text.split('\n')
  const section = ['', `## [${version}] - ${date}`, '', notes, '']
  lines.splice(start, end - start, ...section)

  // Version links run newest first, below any other link definition.
  const link = `[${version}]: ${REPOSITORY}/releases/tag/v${version}`
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  let first = lines.length
  while (first > 0 && LINK.test(lines[first - 1])) first--
  const versionLink = lines.findIndex((line, i) => i >= first && /^\[\d+\.\d+\.\d+\]:/.test(line))
  if (first === lines.length) lines.push('', link)
  else lines.splice(versionLink === -1 ? lines.length : versionLink, 0, link)

  return { changelog: `${lines.join('\n')}\n`, notes: `${notes}\n` }
}

function gitSubjects(since) {
  const range = since ? `${since}..HEAD` : 'HEAD'
  const out = execFileSync('git', ['log', '--no-merges', '--format=%s', range], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  return out.split('\n')
}

function main() {
  const { values } = parseArgs({
    options: {
      version: { type: 'string' },
      since: { type: 'string' },
      notes: { type: 'string' },
      date: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  })
  if (!values.version || !values.notes) {
    throw new ReleaseError('usage: --version X.Y.Z --notes <file> [--since <tag>] [--date YYYY-MM-DD] [--dry-run]')
  }

  const file = join(ROOT, 'CHANGELOG.md')
  const result = release(readFileSync(file, 'utf8'), {
    version: values.version,
    date: values.date ?? new Date().toISOString().slice(0, 10),
    fallback: () => commitList(gitSubjects(values.since)),
  })

  writeFileSync(values.notes, result.notes)
  if (!values['dry-run']) writeFileSync(file, result.changelog)
  process.stdout.write(result.notes)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main()
  } catch (error) {
    if (!(error instanceof ReleaseError)) throw error
    console.error(`release-changelog.mjs: ${error.message}`)
    process.exit(1)
  }
}
