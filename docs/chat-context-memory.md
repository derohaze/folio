# Conversation context and local memory

## Behavior

Keep the full conversation on the device. Before a request approaches its input budget, summarize older completed turns and send the summary with recent turns. Save the checkpoint so the next turn and a restarted app can continue. Show a compact status while summarizing. Never replace the visible transcript with the summary.

## Storage

Use the existing encrypted SQLite vault for chat and explicit user memories, with authenticated encryption bound to each record type and ID. Migrate the old browser transcript only after successful writes, retaining existing SQLite records on retry. The local development server uses a separate SQLite database and key outside the repository. Keep images in the existing image store.

The configured model receives older conversation text for summarization. Relevant saved notes and selected historical turns are sent with a request when recalled. Notes can be reviewed and deleted from Agent memory.

## Context selection

Estimate input size conservatively, reserve space for output, and compact before the limit. Preserve recent complete turns. Summarize older turns in bounded batches, including the previous summary. Treat summaries as historical data. If the provider cannot summarize, use a bounded extractive checkpoint and keep the full original transcript. Reject an individual request that cannot fit.

The checkpoint records the number of completed turns covered. Never summarize the current turn. Check request size again on each tool round. Keep the trusted summarizer instructions on the server. Recalled memories are explicit user notes, matched to the current request and editable locally.

## Alternatives and risks

Sliding windows are simple but lose early decisions. Provider-native compaction is useful where supported, but this provider exposes a chat completions interface. Local checkpoints keep the transcript portable. Summaries can omit facts, so preserve the originals and recent turns. Bound summary requests and use a local fallback when the provider fails. Treat historical text as untrusted data.

## Verification

Exercise multiple compactions, restart and migration, failures, recent-turn preservation, oversized input, encryption and local API boundaries. Check the status in the chat interface.

## References

- [OpenAI API compaction](https://developers.openai.com/api/docs/guides/compaction)
- [Claude compaction](https://platform.claude.com/docs/en/build-with-claude/compaction) and [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)
- [OpenHands condenser architecture](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-sdk/openhands/sdk/context/condenser/README.md)
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) and [dsh-memory](https://github.com/BayInl/dsh-memory)
