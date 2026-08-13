# bootstrap-github

Reusable GitHub Actions bootstrap utilities for managing repository,
environment, and organization secrets and variables via the GitHub REST API.

## Authentication

All requests are authenticated with a token read from the `GH_TOKEN`
environment variable.

## Secrets

```js
const { uploadSecret } = require("@dash-xd/bootstrap-github");

await uploadSecret({
    scope: "repository", // "repository" | "organization" | "environment"
    secretName: "MY_SECRET",
    plaintext: "shh",
    owner: "my-org",
    repo: "my-repo"
});
```

Secret values are encrypted client-side with the target's public key before
being sent to GitHub, per the Actions secrets API.

## Variables

Full CRUD for Actions variables at the repository, environment, and
organization scope:

```js
const {
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable
} = require("@dash-xd/bootstrap-github");

// List
const { variables } = await listVariables({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo"
});

// Get
const variable = await getVariable({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo",
    variableName: "MY_VAR"
});

// Create
await createVariable({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo",
    variableName: "MY_VAR",
    value: "hello"
});

// Update
await updateVariable({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo",
    variableName: "MY_VAR",
    value: "world"
});

// Delete
await deleteVariable({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo",
    variableName: "MY_VAR"
});

// Create-or-update in one call
await upsertVariable({
    scope: "repository",
    owner: "my-org",
    repo: "my-repo",
    variableName: "MY_VAR",
    value: "hello"
});
```

### Batch create/update

`batchUpsertVariables` upserts many variables in one call — accepts either
a `{ NAME: value }` map or an array of `{ name, value }` objects. Every
entry is attempted (a failure on one does not stop the others); the
returned array reports the outcome per variable.

```js
const { batchUpsertVariables } = require("@dash-xd/bootstrap-github");

const results = await batchUpsertVariables({
    scope: "environment",
    owner: "my-org",
    repo: "my-repo",
    environment: "production",
    variables: {
        API_URL: "https://api.example.com",
        FEATURE_FLAG: "true"
    }
});

// [{ name: "API_URL", status: "ok" },
//  { name: "FEATURE_FLAG", status: "ok" }]
// A failed entry looks like { name, status: "error", error: "<message>" }
```

### Scopes

- `repository` — requires `owner`, `repo`
- `environment` — requires `owner`, `repo`, `environment`
- `organization` — requires `org`; optionally `visibility`
  (`"all"` | `"private"` | `"selected"`) and `selectedRepositoryIds`
  when `visibility` is `"selected"`

## Environments

`upsertEnvironment` creates a repository environment if it doesn't already
exist. Idempotent — GitHub's create-environment endpoint updates in place
rather than erroring when the environment is already there, so it's safe
to call on every run.

```js
const { upsertEnvironment } = require("@dash-xd/bootstrap-github");

await upsertEnvironment({
    owner: "my-org",
    repo: "my-repo",
    environmentName: "production"
});
```

## Refreshing a GitHub access token

Exchanges a GitHub OAuth/App refresh token for a new access token, via
`POST https://github.com/login/oauth/access_token`. `clientSecret` is
optional — refresh tokens issued via the device flow belong to a public
client and refresh without one.

```js
const { refreshAccessToken } = require("@dash-xd/bootstrap-github");

const token = await refreshAccessToken({
    clientId: "Iv1.xxxxxxxxxxxxxxxx",
    clientSecret: undefined,
    refreshToken: "ghr_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
});

// token.access_token, token.refresh_token, token.expires_in,
// token.refresh_token_expires_in
```

GitHub rotates the refresh token on every use — persist
`token.refresh_token` (e.g. via `uploadSecret`) before discarding the old
one.

Two typed errors are exported to distinguish unrecoverable failures from
transient ones: `InvalidRefreshTokenError` (the refresh token is invalid or
expired — a new one must be issued out of band) and
`IncorrectClientCredentialsError` (the `clientId`/`clientSecret` pair GitHub
was given doesn't match what it expects for this token).

## GitHub Action: ensure environment exists

A separate composite Action (in the `ensure-environment` subdirectory)
creates a GitHub environment if it doesn't already exist, for use before
`batch update variables` below when the target environment might not be
there yet.

```yaml
- uses: dash-xd/bootstrap-github/ensure-environment@main
  with:
    token: ${{ secrets.GH_TOKEN }}       # needs "Environments" write access
    environment: production
```

Target a different repository the same way as the batch-update action, by
setting `owner`/`repo` (both default to the calling repository).

### Inputs

| Input         | Required | Default                    | Notes |
| ------------- | -------- | --------------------------- | ----- |
| `environment` | yes      | —                            | Environment name to create or confirm exists |
| `token`       | yes      | —                            | Must have "Environments" write access to the target repository |
| `owner`       | no       | calling repository's owner  | |
| `repo`        | no       | calling repository          | |

### Outputs

| Output   | Description |
| -------- | ------------ |
| `result` | JSON object describing the created/existing environment |

## GitHub Action: batch update variables

This repo is also a composite GitHub Action, so another workflow can call
it directly to bulk create/update Actions variables — by default for an
environment on the *calling* repository, or for any repository/organization
the supplied `token` has access to.

```yaml
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.GH_TOKEN }}       # needs access to the target repo/org
    environment: production               # scope defaults to "environment"
    variables: |
      API_URL=https://api.example.com
      FEATURE_FLAG=true
```

Target a different repository (as long as the token has access to it) by
setting `owner`/`repo`; omit them to default to the calling repository
(derived from `GITHUB_REPOSITORY`):

```yaml
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.CROSS_REPO_TOKEN }}
    owner: my-org
    repo: some-other-repo
    environment: production
    variables: |
      API_URL=https://api.example.com
```

Repository or organization scope work the same way:

```yaml
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.GH_TOKEN }}
    scope: organization
    org: my-org
    visibility: all
    variables: '{"SHARED_VAR": "value"}'
```

### Loading variables from a `.env` file

Instead of `variables`, point `env-file` at a `.env` file — exactly one of
the two inputs is required. Standard dotenv syntax is supported: blank
lines, `#` comments, an optional `export ` prefix, and single/double-quoted
values (double quotes unescape `\n`, `\r`, `\"`, `\\`). Multi-line values
aren't supported — use the JSON object form of `variables` for those.

`env-file` accepts three kinds of source:

- **A local path** (relative to the workspace, or absolute) — e.g. a file
  checked out via `actions/checkout` or produced by an earlier step.
- **An `http(s)` URL** — downloaded directly.
- **The GitHub Actions cache** — set `env-file-cache-key` and `env-file`
  becomes the local path the cache is restored into via
  [`actions/cache/restore`](https://github.com/actions/cache) before the
  file is read.

```yaml
# Local file checked out in an earlier step
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.GH_TOKEN }}
    environment: production
    env-file: config/production.env

# Remote URL
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.GH_TOKEN }}
    environment: production
    env-file: https://example.com/production.env

# Restored from the Actions cache
- uses: dash-xd/bootstrap-github@main
  with:
    token: ${{ secrets.GH_TOKEN }}
    environment: production
    env-file: .cache/production.env
    env-file-cache-key: production-env-${{ github.sha }}
```

### Inputs

| Input                      | Required | Default                    | Notes |
| --------------------------- | -------- | --------------------------- | ----- |
| `variables`                 | one of `variables`/`env-file` | —              | Newline-separated `KEY=VALUE` pairs (`#` comments allowed) or a single JSON object |
| `env-file`                   | one of `variables`/`env-file` | —              | Local path, `http(s)` URL, or (with `env-file-cache-key`) the path an Actions cache entry is restored into |
| `env-file-cache-key`         | no       | —                            | Restores `env-file` from the Actions cache before reading it; only valid when `env-file` is a local path |
| `token`                     | yes      | —                            | Must have access to the target repository/organization |
| `scope`                     | no       | `environment`                | `repository` \| `environment` \| `organization` |
| `environment`                | required when `scope: environment` | — | |
| `owner`                     | no       | calling repository's owner  | |
| `repo`                      | no       | calling repository          | |
| `org`                       | required when `scope: organization` | `owner` | |
| `visibility`                 | no       | `all`                        | `all` \| `private` \| `selected` (organization scope only) |
| `selected-repository-ids`   | no       | —                            | Comma-separated repo IDs, used with `visibility: selected` |

### Outputs

| Output   | Description |
| -------- | ------------ |
| `result` | JSON array of `{ name, status, error? }` per variable |
