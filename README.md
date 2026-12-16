# ElevenLabs voice ID audit

Check source files, agent configurations and exported workflows for hardcoded ElevenLabs voice IDs on every pull request. The Node 24 action runs the bundled `aivoicedb-audit` 1.1.0 scanner offline. It leaves the checkout unchanged and needs no API key, npm install or speech credits.

## Add the check

Copy [the workflow](examples/audit.yml) into `.github/workflows/voice-audit.yml` in the repository you want to check. The example uses `aivoicedb/dec31-audit-action@v1`. For production, [pin the audit step to the full reviewed commit SHA](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions).

```yaml
name: Audit ElevenLabs voice IDs
on: [pull_request, workflow_dispatch]
permissions:
  contents: read
jobs:
  voice-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: aivoicedb/dec31-audit-action@v1
        id: audit
        with:
          path: .
```

The optional `path` is relative to the checked-out workspace. It defaults to `.`, which scans the full checkout, including documentation and fixtures. To limit the check to deployable content, point it at a directory such as `agents`.

If you scan this action's own repository, expect matches in the scanner's ID list under `vendor/` and the test fixtures under `test/`. Run `node --test test/audit.test.mjs` to verify the action itself.

## Review existing exports

Open the [AIVoiceDB Agency Audit](https://aivoicedb.com/tools/agency-audit) to review Vapi, Retell, and n8n exports before adding the pull request check.

1. Choose individual files or select a folder. The browser scans up to 300 files and 25 MiB total locally.
2. Review the matches and download a migration report. Where supported, generate an [RFC 6902 JSON Patch](https://www.rfc-editor.org/rfc/rfc6902) for each recognized entry. Patches cover Vapi voice settings, Retell workspace voice IDs, and n8n HTTP Request node URLs. For Retell, look up the replacement ID in the target workspace and enter it manually.
3. Apply the patch to the reviewed export. The patch is for the local JSON document. Provider API calls require their own request bodies. Confirm voice access and test the updated configuration in the target account.
4. Add the workflow above to check future changes. The action is also listed on [GitHub Marketplace](https://github.com/marketplace/actions/aivoicedb-elevenlabs-voice-id-audit).

For callback workflows, see the [8 kHz phone audio benchmark](https://aivoicedb.com/benchmarks/telephony) for offline speech recognition results on isolated digits and commands.

## Optional coding-agent skill

Install the [aivoicedb-voice-picker skill](skills/aivoicedb-voice-picker/SKILL.md) for voice selection, migration reviews, and integration planning.

```sh
npx skills add aivoicedb/dec31-audit-action --skill aivoicedb-voice-picker
```

For manual installation, copy the entire `skills/aivoicedb-voice-picker` folder into your coding agent's skills directory. The [original v1.0.0 skill](https://github.com/aivoicedb/dec31-audit-action/tree/v1.0.0/skills/aivoicedb-voice-picker) remains available for a pinned install.

Ask the agent to review primary and fallback voice IDs using cached catalogs offline or the seven read-only tools at `https://aivoicedb.com/mcp`. Use `plan_voice_integration` or `POST https://aivoicedb.com/api/voice-plan` for a no-key Vapi, Retell, or n8n plan. The [planner guide](https://aivoicedb.com/mcp#voice-plan) has request examples and links to the [OpenAPI schema](https://aivoicedb.com/openapi.json). Send only public voice IDs and generic briefs. Keep exports, credentials, and account data local.

## Interpret results

Any matching ID fails the step. The action also fails if it cannot scan any files. A passing check means the scanned files contained no recognized IDs. Account access and runtime configuration still need separate verification.

| Step output | Count |
| --- | --- |
| `findings` | All findings, counted once per ID per line |
| `dec31` | Matches among the 19 Default IDs expiring December 31, 2026, including Sarah and George |
| `legacy` | Matches among nine earlier legacy IDs, including Rachel and Adam |
| `scanned-files` | Files the scanner read successfully as text |

Review the matching lines. Check [ElevenLabs’ suggested replacements](https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices) for Default voices and evaluate older legacy IDs individually. Confirm access in the target account, audition the voice, test fallback behavior and rerun the check. A replacement can sound different.

## Coverage limits

The scanner matches case-sensitive literal IDs bounded by characters outside `A–Z`, `a–z`, digits and underscore, or by the edges of the text. It cannot resolve names such as Vapi’s `sarah` alias, dynamically assembled values, secrets or provider-side settings.

During traversal it skips `.git`, `node_modules`, `dist`, `build`, `.next`, `.astro`, `.venv`, `venv`, `__pycache__` and `.local`. It skips symlinks, files over 2 MiB, unreadable files, invalid UTF-8, NUL-containing text and files with the following extensions.

```text
.mp3 .wav .png .jpg .jpeg .gif .webp .pdf .zip .woff .woff2 .ico .mp4 .mov
```
