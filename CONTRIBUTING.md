# Contributing to Kenshi MKII Editor

Thanks for contributing. This project can overwrite live game saves, so every
change must preserve the evidence-based format model and the guarded write path.

## Before you start

- Search existing issues and read `AGENTS.md`.
- Read `docs/save-format.md` for codec or model changes and
  `docs/ui-style-guide.md` for UI changes.
- Use [SECURITY.md](SECURITY.md) for vulnerabilities instead of a public issue.
- Do not commit saves, backups, personal paths, cached game indexes, proprietary
  game data, or other users' information.

## Set up

The application lives in `webapp/` and requires Node.js 22 or newer.

```bash
cd webapp
npm install
npm start
```

See `INSTALL_GUIDE.md` for Windows setup and game-path discovery. Keep the app
bound to loopback and close Kenshi before any save mutation.

## Make a change

1. Fork the repository and create a focused branch from `main`.
2. Preserve byte order, latin1 strings, unknown bytes, map key order, per-file
   identifiers, and every invariant documented in `AGENTS.md`.
3. Base new format behavior on measured evidence. Do not guess type codes,
   fields, defaults, or relationships.
4. Route all user-facing writes through `mutationService`; do not bypass the
   game-running check, backup, staging, round-trip verification, hashing, or
   rollback.
5. Add tests for new parsing or mutation behavior and update the relevant docs.
6. Record each user-visible change under `## [Unreleased]` in `CHANGELOG.md`.
   That section becomes the release notes. See [Releases](#releases).

## Validate

Run from `webapp/`:

```bash
npm test
npm run lint
```

CI (`.github/workflows/ci.yml`) runs lint, the tests, a server smoke test and an
installer build on Windows, plus actionlint. Gitleaks scans the new commits for
secrets. CI has no Kenshi save, so most of the suite skips there: a green CI is
not the round-trip proof.

The byte-identical round trip is the minimum safety proof. If it fails, stop and
investigate; never loosen the assertion or normalize unexplained bytes. State
the Kenshi version, sample provenance, and checks performed in the pull request
without uploading proprietary or personal data.

## Pull requests

Explain the user-visible change, format evidence, affected files or record
types, safety invariants, test results, and rollback considerations. Keep
unrelated cleanup separate and identify any conclusion based on limited sample
data.

## Releases

A maintainer dispatches `.github/workflows/release.yml` after `npm test` passes
locally against a real save:

1. The workflow uses the requested version, or the next patch after the latest
   `v*` tag.
2. `scripts/release-changelog.mjs` moves the `## [Unreleased]` section of
   `CHANGELOG.md` under a dated heading for that version.
3. The workflow commits `CHANGELOG.md` to the dispatched branch and tags that
   commit.
4. The release body is that version's section, then
   `releases/nexus-description.md` and the installer's SHA-256.

An empty `## [Unreleased]` section gives a list of the commit subjects since
the previous tag. Write the entry yourself for better notes. Do not add a
version heading by hand.

By participating, you agree to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).
