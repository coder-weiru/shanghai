# shanghai

Shanghai Ma Jiang (上海麻将): a four-player mahjong game for friends on their phones.

See [docs/SPEC.md](docs/SPEC.md) for the rules spec and the app design, [docs/adr](docs/adr/README.md) for architecture decisions, and [docs/design](docs/design/README.md) for component designs.

The stack follows 80 Points: an Expo (React Native) app, a Cloudflare Worker with one Durable Object per table, and a pure TypeScript rules engine, in a pnpm monorepo.

## Development

Requires Node 22+ and pnpm (`corepack enable`).

```sh
pnpm install
pnpm test        # run all tests
pnpm typecheck   # type-check all packages
```

Packages:

- `packages/engine`: the rules engine (pure TypeScript) and a simple computer player, see [docs/design/engine.md](docs/design/engine.md).

The server and the app come next (milestones 3 and 4 in the spec).
