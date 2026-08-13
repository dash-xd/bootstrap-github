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
