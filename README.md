# cron-randomizer

A dependency-free GitHub Action that randomizes selected fields of a workflow cron schedule. It is useful when a workflow should run periodically without always running at the same hour or minute.

## Usage

```yaml
- name: Randomize cron schedule
  uses: NeddM/cron-randomizer@v1
  with:
    whichCron: "0"
    whatToRandomize: "y y n n n"
```

The action only edits the file in the runner workspace. Committing and pushing the change requires a separate step and suitable `contents: write` permissions.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `whatToRandomize` | yes | — | Exactly five `y`/`n` values for minute, hour, day of month, month, and day of week. |
| `whichCron` | no | `0` | Zero-based index of the cron entry to update. |
| `file` | no | current workflow | Relative path to a `.yml` or `.yaml` file inside `GITHUB_WORKSPACE`. |

The generated ranges are minute `0-59`, hour `0-23`, day of month `1-28`, month `1-12`, and day of week `0-6`. Day of month is limited to 28 so the resulting schedule is valid in every month.

To select a file explicitly:

```yaml
- uses: NeddM/cron-randomizer@v1
  with:
    file: .github/workflows/nightly.yml
    whichCron: "1"
    whatToRandomize: "y y n n n"
```

## Security

- The action has no runtime or development dependencies.
- File paths are resolved after symlinks and must remain inside `GITHUB_WORKSPACE`.
- Only YAML files are accepted.
- Inputs and cron field counts are validated before the file is modified.

Pinning an action to a full commit SHA offers the strongest protection against tag movement. The major tag is provided for users who prefer automatic compatible updates.

## Development

Node.js 20 or later is required for development. GitHub Actions executes the packaged action on Node.js 24.

```shell
npm ci
npm run check
```

`npm run package` copies the reviewed source into `dist/index.js`, which GitHub Actions executes. Commit both files when changing the action.
