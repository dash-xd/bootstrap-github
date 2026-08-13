const { github } = require("./client");

function getCollectionPath({
    scope,
    org,
    owner,
    repo,
    environment
}) {
    switch (scope) {
        case "organization":
            return `/orgs/${org}/actions/variables`;

        case "repository":
            return `/repos/${owner}/${repo}/actions/variables`;

        case "environment":
            return `/repos/${owner}/${repo}/environments/${environment}/variables`;

        default:
            throw new Error(
                `Unsupported variable scope: ${scope}`
            );
    }
}

function getVariablePath(params) {
    return `${getCollectionPath(params)}/${params.variableName}`;
}

async function listVariables({
    scope,
    org,
    owner,
    repo,
    environment,
    perPage = 30,
    page = 1
}) {
    const path = getCollectionPath({
        scope,
        org,
        owner,
        repo,
        environment
    });

    const response = await github(
        `${path}?per_page=${perPage}&page=${page}`
    );

    return response.json();
}

async function getVariable({
    scope,
    variableName,
    org,
    owner,
    repo,
    environment
}) {
    const response = await github(
        getVariablePath({
            scope,
            variableName,
            org,
            owner,
            repo,
            environment
        })
    );

    return response.json();
}

async function createVariable({
    scope,
    variableName,
    value,
    org,
    owner,
    repo,
    environment,
    visibility = "all",
    selectedRepositoryIds
}) {
    const path = getCollectionPath({
        scope,
        org,
        owner,
        repo,
        environment
    });

    const body = {
        name: variableName,
        value
    };

    if (scope === "organization") {
        body.visibility = visibility;

        if (visibility === "selected" && selectedRepositoryIds) {
            body.selected_repository_ids = selectedRepositoryIds;
        }
    }

    await github(path, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });
}

async function updateVariable({
    scope,
    variableName,
    value,
    org,
    owner,
    repo,
    environment,
    visibility,
    selectedRepositoryIds
}) {
    const path = getVariablePath({
        scope,
        variableName,
        org,
        owner,
        repo,
        environment
    });

    const body = {
        name: variableName
    };

    if (value !== undefined) {
        body.value = value;
    }

    if (scope === "organization") {
        if (visibility) {
            body.visibility = visibility;
        }

        if (visibility === "selected" && selectedRepositoryIds) {
            body.selected_repository_ids = selectedRepositoryIds;
        }
    }

    await github(path, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });
}

async function deleteVariable({
    scope,
    variableName,
    org,
    owner,
    repo,
    environment
}) {
    await github(
        getVariablePath({
            scope,
            variableName,
            org,
            owner,
            repo,
            environment
        }),
        {
            method: "DELETE"
        }
    );
}

async function upsertVariable(params) {
    try {
        await createVariable(params);
    } catch (error) {
        if (!/^409 /.test(error.message)) {
            throw error;
        }

        await updateVariable(params);
    }
}

function normalizeVariables(variables) {
    if (Array.isArray(variables)) {
        return variables.map(({ name, value }) => ({ name, value }));
    }

    return Object.entries(variables || {}).map(([name, value]) => ({
        name,
        value
    }));
}

async function batchUpsertVariables({
    scope,
    variables,
    org,
    owner,
    repo,
    environment,
    visibility,
    selectedRepositoryIds
}) {
    const entries = normalizeVariables(variables);
    const results = [];

    for (const { name, value } of entries) {
        try {
            await upsertVariable({
                scope,
                variableName: name,
                value,
                org,
                owner,
                repo,
                environment,
                visibility,
                selectedRepositoryIds
            });

            results.push({ name, status: "ok" });
        } catch (error) {
            results.push({ name, status: "error", error: error.message });
        }
    }

    return results;
}

module.exports = {
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable,
    batchUpsertVariables
};
