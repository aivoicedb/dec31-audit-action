# ElevenLabs voice ID audit

Catch hardcoded voice IDs in code, agent configurations and workflow exports on pull requests. The action runs on Node 24, flags Adam and Bella for review, and has an optional phone check. To fix IDs in place, see the [migration steps](https://aivoicedb.com/migrate). Scanning and report generation run offline on the runner, change nothing in the checkout unless you ask for a SARIF or badge file, and require no API keys, npm install or speech credits.

## Preview a report locally

Run from your project root with Node.js 18+.

```sh
npx aivoicedb-audit . --report html --output ../voice-audit.html
```

`npx` may download the package. The scanner checks eligible local text files up to 2 MiB without uploading or editing them. Open `../voice-audit.html` to review matches. The command refuses to overwrite an existing report. Exit code 1 means it found IDs to review.

Brian and Sarah appear on the [December 31, 2026 replacement list](https://aivoicedb.com/dec-31?src=readme-report). Adam and Bella are Default voices that ElevenLabs leaves off that list, so the audit flags them for manual review. Rachel and seven other older IDs already return [a different voice](https://aivoicedb.com/legacy-voices).

## Add the check

Save this workflow as `.github/workflows/voice-audit.yml`. The example uses `@main` for staging. For production, [pin the audit step to a full reviewed commit SHA](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions).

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
      - uses: aivoicedb/dec31-audit-action@main
        id: audit
        with:
          path: .
          report: markdown
      - name: Save the migration report
        if: ${{ !cancelled() && steps.audit.outputs.report-path != '' }}
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: voice-migration
          path: ${{ steps.audit.outputs.report-path }}
          retention-days: 1
```

For summary only, omit `report` and the entire upload step. The optional `path` defaults to `.` and accepts a checkout-relative file or directory. Choose a folder such as `agents` to exclude unrelated documentation and fixtures.

## Other providers

The action also warns about speech models and voices with a shutdown date at OpenAI (January 6 and 20, 2027), Cartesia (October 20, 2026) and Retell (OpenAI voices, January 25, 2027). These are warnings and do not fail the step. Add `strict: 'true'` under `with` to fail on them. The scan reads text patterns, so a model name quoted in a sentence can occasionally be flagged.

Set `sarif-file` to a relative path to write a SARIF 2.1.0 file for GitHub Code Scanning. Upload it in a separate step.

## Show a badge

Set `badge-file` to save the result as a small JSON file. The badge says `clean`, `3 to fix` or `unknown`. OpenAI, Cartesia and Retell matches count toward the number.

```yaml
      - uses: aivoicedb/dec31-audit-action@v1
        id: audit
        with:
          badge-file: .github/aivoicedb-badge.json
```

Commit that file to your default branch, for example from a weekly run, then add this to your README with your own repository name.

```md
[![voice audit](https://img.shields.io/endpoint?url=https%3A%2F%2Faivoicedb.com%2Fapi%2Fbadge%2Frepo.json%3Frepo%3DOWNER%2FNAME)](https://aivoicedb.com/radar)
```

The badge is green only when the last scan finished, read at least one file, found nothing and is less than 30 days old. A failed, missing or old scan shows `unknown`. Our server reads only `.github/aivoicedb-badge.json`, so the repository has to be public. The `badge` step output holds the same text.

## Optional phone check on `@main`

To opt in, add `phone: 'true'` under `with` on the `aivoicedb/dec31-audit-action@main` step. For JSON objects that explicitly identify an ElevenLabs provider or model, the check counts Flash v2.5 and `ulaw_8000` separately, alongside other or missing values. It reads `model_id`, `modelId` or Vapi’s `model`, and `output_format` or `outputFormat`.

These advisory counts do not affect the audit result. The check runs offline, uses no credits and measures no latency. Twilio Media Streams expects raw 8 kHz μ-law audio for playback. Hosted platforms may transcode audio before delivery.

## Read the result

Open the workflow run summary for clean scans, findings or errors. For matches, it groups counts and audition links by voice, up to 29 rows, without file paths. GitHub annotations identify the first 50 matches. A match fails the audit step. An incomplete scan or zero readable files also fails the check.

| Step output | Meaning |
| --- | --- |
| `findings` | Total occurrences, including repeated IDs on one line |
| `dec31` | Occurrences of the 19 default IDs retiring December 31, 2026, plus the broken Callum replacement ID from the ElevenLabs table |
| `legacy` | Occurrences of Adam, Bella and eight older premade IDs for manual review |
| `other-providers` | OpenAI, Cartesia and Retell models and voices with a shutdown date |
| `scanned-files` | Files read successfully as text |
| `badge` | `clean`, `N to fix` or `unknown`, set only when `badge-file` is used |
| `report-path` | Generated report directory under `RUNNER_TEMP` when requested and available |

## Download a migration report

Set `report` to `markdown`, `html`, `json` or `all`. The default is `none`. The example uploads the report even when findings fail the audit. Download **voice-migration** from the run’s **Artifacts** section within one day.

The scanner uploads nothing. GitHub stores job summaries and logs, which can include file annotations. The separate upload step sends the report to GitHub. Reports include relative paths, line and column numbers, matched IDs and deployment examples. They omit source lines. Check who can access artifacts before enabling uploads. Opening an audition link visits AIVoiceDB with the fixed tag `?src=gh-action` for aggregate counts. Links contain no repository names or paths.

## Review a replacement

Compare [official replacements](https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices) with your existing voice. Legacy suggestions require manual review. Voice Library API access requires a paid ElevenLabs plan, including for Infinity voices. Verify availability in the target account before changing a free-tier quickstart.

Use the SDK, Vapi or n8n examples on a staging copy. Keep credentials and other settings local. For Retell, find or import the voice in the target workspace and use the returned Retell `voice_id`. Never paste an upstream ElevenLabs ID into that field. Check fallbacks and rerun CI.

## Coverage and related tools

The scanner matches case-sensitive literal IDs at text boundaries or beside characters outside letters, digits and underscores. It cannot resolve aliases such as Vapi’s `sarah`, dynamically assembled values or provider-side settings. It skips symlinks, common dependency and build directories, binary files, invalid UTF-8 and files over 2 MiB. A passing check covers only the text scanned.

- [Agency Audit](https://aivoicedb.com/tools/agency-audit) checks local exports and prepares guarded JSON patches.
- [Phone codec benchmark](https://aivoicedb.com/benchmarks/telephony) compares speech recognition on isolated digits and commands.
- [Voice picker skill](skills/aivoicedb-voice-picker/SKILL.md) helps coding agents review voices. Install with `npx skills add aivoicedb/dec31-audit-action --skill aivoicedb-voice-picker`. Use only public IDs or generic briefs with the [remote planner](https://aivoicedb.com/mcp#voice-plan).
- [GitHub Marketplace listing](https://github.com/marketplace/actions/aivoicedb-elevenlabs-voice-id-audit)

To test the action itself, run `node --test test/*.test.mjs`. Scanning this whole repository will find IDs in the bundled catalog and fixtures.
