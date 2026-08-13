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

### Inputs

| Input                      | Required | Default                    | Notes |
| --------------------------- | -------- | --------------------------- | ----- |
| `variables`                 | yes      | —                            | Newline-separated `KEY=VALUE` pairs (`#` comments allowed) or a single JSON object |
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
