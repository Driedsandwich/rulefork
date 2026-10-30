# API checks made during implementation

All Mozaik names used by the application were checked in the installed `@mozaik-ai/core@4.1.0/dist/index.d.ts` before implementation. No internal deep imports are used. The npm lockfile pins the package and transitive graph.

| Used surface | Installed declaration |
| --- | --- |
| `ModelMessageItem.rehydrate`, `content.text` | lines 32–43 |
| `ModelContext.create`, `id`, `getItems`, `addContextItem(s)` | lines 74–86 |
| `UserMessageItem`, `DeveloperMessageItem` | lines 88–110 |
| `SituationSpecification`, `SituationHandler`, `SituationContext` | lines 136–155 |
| `Participant.getId`, `getManifest`, `setHandlers` | lines 164–170 |
| `SemanticEvent.create` | lines 172–180 |
| `TokenUsage` fields, `InferenceInput`, `InferenceOutput`, `InferenceRunner` | lines 264–299 |
| `Endpoint`, `endpointMapper`, model specification | lines 301–322 |
| `StructuredOutputFormat` | lines 334–338 |
| `Agent.getDeveloperMessage`, `createAgent`, `createHuman` | lines 426–468 |
| `RuntimeState`, `RuntimeService.getInferenceRunner`, `defineRuntime`, `supportedModels` | lines 470–513 |
| `AnthropicMessages`, `GeminiGenerateContent` and their public mappers | lines 588–622 |

The event names/payloads (`message_received.started`, `model.answer`, `loopId`) were checked against the supplied [prep reference](prep/mozaik_reference.md) and installed bundle, then exercised in offline integration tests. `runLoop` returns void. The runner converts terminal failures to explicit failure envelopes because 4.1.0 does not catch asynchronous runner errors; the application marks those tasks failed.

The [official mock runner example](https://github.com/jigjoy-ai/mozaik-examples/blob/8e063bdf198de830567721a12bb1581c95a5ae78/custom-inference-runner/src/runner.ts) was retrieved and checked during implementation. RuleFork uses the same `ModelMessageItem` / `inference.output` approach. The mock can access curated fixture answers; live prompts cannot.

Provider transport uses the public Mozaik native mappers and `Endpoint` interface, with official SDK calls. The installed `@anthropic-ai/sdk@0.74.0/client.d.ts` documents `maxRetries` and `timeout`; `@google/genai@2.32.0/dist/genai.d.ts` documents `httpOptions.retryOptions.attempts` (1 means no retries) and timeout. Offline stub-transport tests verify both 503 paths make exactly one SDK request, structured-output wire formats, returned usage, and output-token caps. Those tests make no real requests. Subsequently, the owner produced [live run 1](../runs/live-1/README.md), a real Gemini run that failed ambiguity detection.

For the convergence fix, `RuntimeState`, `defineRuntime`, `runLoop`, `createAgent`, `SituationHandler`, `SemanticEvent`, `InferenceRunner` and `StructuredOutputFormat` were rechecked in the installed declarations above before modification. Scouting uses these existing APIs only. Candidate lists and atomic claims are application-owned fields on the shared runtime state, not invented Mozaik methods. This revision made no network/provider calls.

Mozaik automatically constructs a Cloud client in its loop visitor. The installed `@mozaik-ai/cloud-sdk@0.1.3` checks `MOZAIK_API_KEY` by nullish lookup and disables telemetry for an empty string. RuleFork explicitly uses that setting so neither cached Cloud credentials nor a local .env can activate rule-text uploads. The dependency emits a warning per loop; it is left visible.

Runtime requirement: Node 22.12+; originally verified on Node 22.23.4 and this revision on 22.22.3. The Mozaik CommonJS entry point requires the ESM-only Cloud SDK, so older Node runtimes cannot be assumed compatible merely from core's declarations.

References: [runtime](https://docs.jigjoy.ai/docs/runtime), [shared state](https://docs.jigjoy.ai/docs/runtime-state), [models](https://docs.jigjoy.ai/docs/models), [structured output](https://docs.jigjoy.ai/docs/structured-output).
