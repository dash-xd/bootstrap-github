const fs = require("node:fs");
const path = require("node:path");

const { batchUpsertVariables } = require(
    path.join(__dirname, "..", "lib", "variables")
);

const URL_PATTERN = /^https?:\/\//i;

function parseDotenv(content) {
    const trimmed = (content || "").trim();

    if (!trimmed) {
        return {};
    }

    if (trimmed.startsWith("{")) {
        return JSON.parse(trimmed);
    }

    const variables = {};

    for (const rawLine of content.split(/\r?\n/)) {
        let line = rawLine.trim();

        if (!line || line.startsWith("#")) {
            continue;
        }

        if (line.startsWith("export ")) {
            line = line.slice("export ".length).trim();
        }

        const separator = line.indexOf("=");

        if (separator === -1) {
            throw new Error(
                `Invalid line (expected KEY=VALUE): ${rawLine}`
            );
        }

        const name = line.slice(0, separator).trim();
        let value = line.slice(separator + 1).trim();

        const quote = value[0];

        if (
            (quote === '"' || quote === "'") &&
            value.length >= 2 &&
            value.endsWith(quote)
        ) {
            value = value.slice(1, -1);

            if (quote === '"') {
                value = value
                    .replace(/\\n/g, "\n")
                    .replace(/\\r/g, "\r")
                    .replace(/\\"/g, '"')
                    .replace(/\\\\/g, "\\");
            }
        }

        variables[name] = value;
    }

    return variables;
}

async function readEnvFile(source) {
    if (URL_PATTERN.test(source)) {
        const response = await fetch(source);

        if (!response.ok) {
            throw new Error(
                `Failed to download env file from ${source}: ` +
                `${response.status} ${response.statusText}`
            );
        }

        return response.text();
    }

    const resolved = path.isAbsolute(source)
        ? source
        : path.join(process.env.GITHUB_WORKSPACE || process.cwd(), source);

    if (!fs.existsSync(resolved)) {
        throw new Error(`env file not found: ${resolved}`);
    }

    return fs.readFileSync(resolved, "utf8");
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

async function resolveVariables() {
    const variablesInput = process.env.INPUT_VARIABLES || "";
    const envFileInput = (process.env.INPUT_ENV_FILE || "").trim();
    const envFileCacheKey = (process.env.INPUT_ENV_FILE_CACHE_KEY || "").trim();

    if (variablesInput.trim() && envFileInput) {
        throw new Error(
            "Provide either `variables` or `env-file`, not both."
        );
    }

    if (envFileCacheKey && !envFileInput) {
        throw new Error(
            "`env-file` is required when `env-file-cache-key` is set " +
            "(it's the local path the cache is restored into)."
        );
    }

    if (envFileCacheKey && URL_PATTERN.test(envFileInput)) {
        throw new Error(
            "`env-file-cache-key` only applies to a local `env-file` path, " +
            "not a remote URL."
        );
    }

    if (!variablesInput.trim() && !envFileInput) {
        throw new Error("One of `variables` or `env-file` is required.");
    }

    const content = envFileInput
        ? await readEnvFile(envFileInput)
        : variablesInput;

    return parseDotenv(content);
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

    const variables = await resolveVariables();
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
