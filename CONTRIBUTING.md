# Contributing

Thank you for your interest in contributing to `mantisbt-mcp-server`!

## Prerequisites

+ Node.js ≥ 22
+ A MantisBT instance with a valid API token for integration testing

## Setup

```bash
git clone https://codeberg.org/dpesch/mantisbt-mcp-server
cd mantisbt-mcp-server
npm run init   # checks Node ≥ 22, installs dependencies and git hooks, runs a typecheck
npm run build
```

## Development

```bash
npm run dev       # TypeScript watch mode
npm run typecheck # Type check without emitting files
npm run build     # Single build
npm test          # Run tests (vitest) — CI runs them too
```

Set the required environment variables:

```bash
export MANTIS_BASE_URL="https://your-mantis-instance.example.com/api/rest"
export MANTIS_API_KEY="your-api-token"
node dist/index.js
```

### Bundled server

`npm run build` also writes `dist/bundle.mjs`, the server with all required dependencies in one file, and `dist/THIRD-PARTY-LICENSES.txt` (`scripts/bundle.mjs`, Rolldown). The Claude Code plugin ships these files. `npm run dev` does not update them.

+ `rolldown` is pinned to an exact version, so an update never changes the bundle unnoticed. `tests/bundle.test.ts` starts the bundle in a folder without `node_modules`.
+ `@huggingface/transformers` stays outside the bundle because it is optional.
+ The build fails when a bundled package has no license file or an import cannot be resolved.

## Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes following [Conventional Commits](https://www.conventionalcommits.org/)
4. Push and open a pull request against `main`

Please describe **why** you made the change, not just what you changed.

Pull requests are welcome on [Codeberg](https://codeberg.org/dpesch/mantisbt-mcp-server/pulls) and on [GitHub](https://github.com/dpesch/mantisbt-mcp-server/pulls) — I review both.

> **Note:** Both public repositories are mirrors of a private main repository. Pull requests are therefore integrated via cherry-pick rather than merged through the web interface. Your contribution will be credited in the commit message and CHANGELOG.

## Release process

Releases are published automatically when a version tag is pushed. Codeberg (`.gitea/workflows/ci.yml`) runs the tests and creates the Codeberg release. GitHub (`.github/workflows/release.yml`) receives the tag through the mirror, runs the tests, publishes to npm and creates the GitHub release. npm accepts the package through [trusted publishing](https://docs.npmjs.com/trusted-publishers), so there is no npm token.

To trigger a release, bump the version in `package.json` and `server.json`, update `CHANGELOG.md`, commit, and push a tag:

```bash
git tag v1.2.3
git push origin main --tags
```

---

## Reporting Issues

Open an issue on [Codeberg](https://codeberg.org/dpesch/mantisbt-mcp-server/issues) or [GitHub](https://github.com/dpesch/mantisbt-mcp-server/issues) — whichever you prefer. Ideas, questions, and general feedback are just as welcome as bug reports. For a bug, please include:
+ A clear description of the problem
+ Steps to reproduce
+ Expected vs. actual behavior
+ Node.js version, OS, and MantisBT version

## Code Style

+ TypeScript strict mode
+ No external HTTP libraries (use `fetch`)
+ Keep the module structure: `src/tools/` for MCP tool registrations (the search tools are registered in `src/search/tools.ts`)
+ Add every new tool to `TOOL_GROUPS` in `src/toolsets.ts`; `tests/toolsets.test.ts` checks both directions (every registered tool has a group, every grouped tool exists)
+ English for code and comments; German is welcome in issues and PRs

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).