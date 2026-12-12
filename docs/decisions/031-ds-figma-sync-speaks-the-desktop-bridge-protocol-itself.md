# ADR 031: ds figma sync speaks the Desktop Bridge plugin's protocol itself

- Date: 2026-12-12
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-12, by Ben Averill, at the milestone 6 review, with ds sync and hash-checked writes added from that review's decisions)

## Context

ADR 030 makes `ds generate` write `packages/figma/`: Plugin API chunks, run in the manifest's order through the Figma Console MCP's `figma_execute`. The brief's success criterion is that a token change reaches CSS, Storybook, and Figma "with one command and no manual edits". Running chunks through the MCP takes an agent: one tool call per chunk, with the agent reading each report. That is not one command, and a person without an agent cannot run it.

The facts that shape the choice:

- **How the plugin connects.** Figma plugins cannot listen for connections; they can only dial out to domains their manifest allows. The Desktop Bridge plugin (figma-console-mcp 2.5.2, MIT) allows `localhost` ports 9223 to 9232.
- **How it finds a server.** It polls `GET /health` on each of those ports, and treats a reply of `{ status: 'ok', version, clients }` as an MCP server. It then opens a WebSocket to that port and reports its file in a `FILE_INFO` message.
- **How it runs code.** It answers `{ id, method: 'EXECUTE_CODE', params: { code, timeout } }` with `{ id, result: { success, result, error } }`. It connects to every server it finds at once, so a CLI on a free port does not displace the MCP.
- **No public interface.** The MCP server itself has no API for other programs. It speaks MCP over stdio to one client.
- **Dependencies.** Node has a WebSocket client but no WebSocket server, and the working rules ask before adding a dependency.
- **The Figma REST API.** It cannot create components, and its variables endpoint is Enterprise only (ADR 030).

## Decision

`ds figma sync [component]` runs `packages/figma/` in the Figma file with no agent in between.

1. **Rebuild and compare.** It builds the chunks from the sources, the same as `ds generate`, and requires them to match the committed `packages/figma/`. The file never runs ahead of the repo.
2. **Host a bridge endpoint.** It listens on the first free port from 9223 to 9232 (`cli/src/lib/figma-bridge.ts`) and speaks the protocol above: the `/health` reply, the WebSocket handshake, `FILE_INFO`, and `EXECUTE_CODE`. The WebSocket server is about 100 lines of RFC 6455 (text frames, fragments, ping, close), written in the repo rather than added as a dependency. Like the MCP, it accepts connections only from no origin, `null`, or Figma's own origins.
3. **Wait for the right file.** It waits (`--wait`, 30 seconds by default) for the plugin to report the file `manifest.json` names, "Datum". If the plugin is open in another file, it names that file. Each chunk's own guard still refuses any other file.
4. **Run in order.** It sends each chunk in manifest order and prints its counts.
   - It stops at the first chunk that fails or reports errors. Every chunk is an upsert, so running it again is safe.
   - A chunk's warnings and errors carry a problem and its fix, which the CLI prints like any other issue.
   - Naming a component runs the preflight and that component's chunk alone.
5. **Prune only when asked.** With `--prune` it sets each chunk's `PRUNE` to true. Without it, stale items in the file are listed, and nothing is removed.
6. **Write only what changed.** Variables are compared value by value. Each text style, glyph, and variant carries a hash of its data and of the runtime section that writes it, stored on the node as shared plugin data. A chunk skips an item whose mark matches and counts it as unchanged, so the counts show what really changed. `--force` sets each chunk's `FORCE` to true and rewrites everything, to repair an edit made by hand in Figma, which the hash cannot see.
7. **Check in CI.** CI has no Figma, so it runs `ds figma sync --check`, which stops before the file: the chunks match their sources, and each parses as the plugin will run it.
8. **Warn on an untested plugin.** It warns when the plugin's major version differs from the one the protocol was checked against, 2.5.2.

`ds sync` runs `ds build`, `ds generate`, and `ds figma sync` in that order and stops at the first that fails, so a source change reaches every output, the Figma file included, with one command (the owner's choice at the milestone 6 review). `ds sync --check` runs each step's check and never reaches Figma.

Running chunks through `figma_execute` stays a working path, for an agent that is already in the file.

## Alternatives considered

- **Keep the MCP as the only path.** One command would mean "ask an agent". People without Claude Code could not sync, and an agent would spend a tool call and a report read on each chunk.
- **Drive the MCP server as a client.** It speaks MCP over stdio to the one client that started it. A second instance would compete with the user's agent for the same plugin connection and adds a process to manage. Its port discovery already lets the plugin hold several connections, which a small server uses directly.
- **A WebSocket dependency (`ws`).** It is the standard choice and well tested. The bridge needs only text frames to and from one local plugin, which RFC 6455 makes small enough to own. The dependency would have needed the owner's approval for one server. If the protocol grows (compression, binary frames), adding `ws` is the right change.
- **A Datum plugin of its own.** This is the cleanest coupling: our manifest, our protocol, published or imported as a development plugin. It is another artifact to build, sign in, and keep importing, and it would duplicate the bridge the owner already runs for the MCP. It becomes the right answer if the Desktop Bridge's protocol changes often.
- **Serve chunks over HTTP and have an agent fetch them.** This is how ADR 030's first run worked. It still needs an agent to start each chunk.

## Consequences

- **One command.** `npm run sync` (`ds sync`) takes a token or spec change to CSS, TypeScript, Swift, React, the stories, and the Figma file in about ten seconds; `ds figma sync` alone updates the file in about five.
- **Generated files are written only when they change.** Running `ds build` and `ds generate` in one process tripped a Windows lock: a file just written by `ds build` was briefly held (by a watcher or an indexer) when `ds generate` rewrote it. Each output now skips a file whose content is current and retries a briefly held one for about two seconds, so a rebuild touches only what changed.
- **A third-party protocol.** `ds figma sync` depends on the plugin's protocol, which is not a public API.
  - All of it lives in one module.
  - The tests check that module against a fake plugin on Node's own WebSocket client.
  - The command warns when the plugin's major version differs from 2.5.2.
  - A breaking change shows up as a failed sync, never as a wrong file, because each chunk still guards the file and reports what it did.
- **One port.** The sync holds one of the plugin's ten ports while it runs. With ten MCP instances open it fails, and says which range is full.
- **No comparison in CI.** The Figma file is not in the repo, so CI cannot compare it. `--check` proves only that what would be sent is current and parses. A change in the repo shows on the next sync as a nonzero `updated` count, for variables, text styles, glyphs, and variants alike. An edit made by hand in Figma to a variable shows the same way; one to a style, glyph, or variant does not, since only its hash is compared, so `--force` rewrites them.
- **Follow-up (m6, Code Connect):** the sync is where Code Connect links will be written once that task lands.

## Industry practice

- **Plugins dial out.** Figma plugins can only reach domains their manifest allows, so tools that drive Figma from outside run a local server that a plugin connects to. The Figma Console MCP works this way, as do other agent bridges such as Cursor Talk to Figma. `ds figma sync` is one more such server, sharing the existing plugin's connection rather than shipping a second plugin.
- **Token tools.** Tokens Studio, for example, pull from a git provider inside the plugin UI. The designer starts the sync from Figma. Datum starts it from the repo, the source of truth, which keeps the one-way flow in the brief.
- **Small protocols in the repo.** Projects often keep a minimal WebSocket server in the repo when they need only local text frames to one known client. Larger projects take `ws` once they need compression or many clients.

## Links

- [ADR 030](030-figma-is-generated-as-plugin-chunks-run-through-the-figma-console-mcp.md): the chunks this command runs
- [ADR 001](001-spike-findings.md): the spike that chose the Figma Console MCP
- [Product brief, Layer 3](../product-brief.md)
- `cli/src/commands/figma.ts`, `cli/src/stages/figma-sync.ts`, `cli/src/lib/figma-bridge.ts`, `cli/test/figma-sync.test.ts`
