# Contributing

Use Node.js 22 or newer and npm. Run `npm ci` at the repository root to install the toolkit and demo workspace dependencies.

- Run `npm test` to compile the library and test its public APIs and CLI.
- Run `npm run demo:build` and `npm run test:demo` to verify the production demo.
- Run `npm pack --dry-run` when changing the package layout, exports, or CLI.
- Add a regression test when fixing a bug and update the README when public behavior changes.

Open a pull request against `main` that describes the change, how to reproduce the original issue if applicable, and what you verified. Keep screenshots and fixture data free of secrets and personal information. Report security concerns privately using [SECURITY.md](SECURITY.md).
