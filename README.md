# Baton

**Your data never leaves your device.** Baton has no server, no analytics and no telemetry. A conversation leaves
your browser only when you paste a handoff into another assistant yourself.

Baton is a Chrome extension that captures your ChatGPT and Claude conversations into an
[open format](docs/SPEC.md), keeps a short checkpoint of where you are, and hands the conversation to the other
assistant in one click. When you come back, it merges what happened there into the original thread. You always press
send yourself.

> Status: early development (milestone M0). Nothing to install yet.

## Development

```sh
corepack enable        # once, to get pnpm
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter extension dev
```

See [CLAUDE.md](CLAUDE.md) for the repo layout and rules, [docs/adr/](docs/adr/) for design decisions, and
[docs/specs/](docs/specs/) for the product specs.
