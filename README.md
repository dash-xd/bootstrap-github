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
