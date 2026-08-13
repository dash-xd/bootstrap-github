const fs = require("node:fs");
const path = require("node:path");

const { batchUpsertVariables } = require(
    path.join(__dirname, "..", "lib", "variables")
);

function parseVariables(raw) {
    const trimmed = (raw || "").trim();

    if (!trimmed) {
        return {};
    }

    if (trimmed.startsWith("{")) {
        return JSON.parse(trimmed);
    }

    const variables = {};

    for (const line of trimmed.split("\n")) {
        const entry = line.trim();

        if (!entry || entry.startsWith("#")) {
            continue;
        }

        const separator = entry.indexOf("=");

        if (separator === -1) {
            throw new Error(
                `Invalid line in \`variables\` input (expected KEY=VALUE): ${entry}`
            );
        }

        const name = entry.slice(0, separator).trim();
        const value = entry.slice(separator + 1);

        variables[name] = value;
    }

    return variables;
}

function splitRepository(repository) {
    const [owner, repo] = (repository || "").split("/");
    return { owner, repo };
}

function parseSelectedRepositoryIds(raw) {
    const trimmed = (raw || "").trim();

    if (!trimmed) {
        return undefined;
    }

    return trimmed
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .map(Number);
}

function writeOutput(name, value) {
    if (!process.env.GITHUB_OUTPUT) {
        return;
    }

    const delimiter = `ghadelimiter_${Date.now()}_${name}`;

    fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `${name}<<${delimiter}\n${value}\n${delimiter}\n`
    );
}

async function main() {
    const defaults = splitRepository(process.env.GITHUB_REPOSITORY);

    const scope = process.env.INPUT_SCOPE || "environment";
    const owner = process.env.INPUT_OWNER || defaults.owner;
    const repo = process.env.INPUT_REPO || defaults.repo;
    const org = process.env.INPUT_ORG || owner;
    const environment = process.env.INPUT_ENVIRONMENT || undefined;
    const visibility = process.env.INPUT_VISIBILITY || undefined;
    const selectedRepositoryIds = parseSelectedRepositoryIds(
        process.env.INPUT_SELECTED_REPOSITORY_IDS
    );

    if (scope === "environment" && !environment) {
        throw new Error(
            "`environment` input is required when `scope` is \"environment\""
        );
    }

    if (scope === "organization" && !org) {
        throw new Error(
            "`org` input is required when `scope` is \"organization\""
        );
    }

    if (scope !== "organization" && (!owner || !repo)) {
        throw new Error(
            "`owner` and `repo` are required (defaults come from GITHUB_REPOSITORY " +
            "when not set explicitly)"
        );
    }

    const variables = parseVariables(process.env.INPUT_VARIABLES);
    const names = Object.keys(variables);

    if (names.length === 0) {
        console.log("No variables provided, nothing to do.");
        writeOutput("result", "[]");
        return;
    }

    const results = await batchUpsertVariables({
        scope,
        variables,
        org,
        owner,
        repo,
        environment,
        visibility,
        selectedRepositoryIds
    });

    for (const result of results) {
        if (result.status === "ok") {
            console.log(`✔ ${result.name}`);
        } else {
            console.error(`✘ ${result.name}: ${result.error}`);
        }
    }

    writeOutput("result", JSON.stringify(results));

    const failed = results.filter((result) => result.status === "error");

    if (failed.length > 0) {
        throw new Error(
            `${failed.length} of ${results.length} variable(s) failed to update: ` +
            failed.map((result) => result.name).join(", ")
        );
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
