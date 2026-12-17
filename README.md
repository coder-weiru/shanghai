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
- `packages/protocol`: the messages between the app and a table, checked with Zod, see [docs/design/protocol.md](docs/design/protocol.md).
- `apps/server`: the Cloudflare Worker and one Durable Object per table (lobby, claim windows, computer players), see [docs/design/server.md](docs/design/server.md).
- `apps/mobile`: the Expo app (iPhone, Android and web): home, lobby, table and hand result, in the Classic world, see [docs/design/mobile.md](docs/design/mobile.md).

Play it locally in a browser:

```sh
cd apps/mobile && EXPO_PUBLIC_SERVER_URL=self pnpm expo export --platform web
cd ../server && pnpm dev   # then open http://localhost:8787
```

Or run the app with live reload (`cd apps/mobile && pnpm web`) against `pnpm dev` in `apps/server`.
