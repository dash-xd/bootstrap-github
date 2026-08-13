const fs = require("node:fs");
const path = require("node:path");

const { upsertEnvironment } = require(
    path.join(__dirname, "..", "lib", "environments")
);

function splitRepository(repository) {
    const [owner, repo] = (repository || "").split("/");
    return { owner, repo };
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

    const owner = process.env.INPUT_OWNER || defaults.owner;
    const repo = process.env.INPUT_REPO || defaults.repo;
    const environmentName = (process.env.INPUT_ENVIRONMENT || "").trim();

    if (!environmentName) {
        throw new Error("`environment` input is required");
    }

    if (!owner || !repo) {
        throw new Error(
            "`owner` and `repo` are required (defaults come from GITHUB_REPOSITORY " +
            "when not set explicitly)"
        );
    }

    const result = await upsertEnvironment({ owner, repo, environmentName });

    console.log(`✔ environment "${environmentName}" ready on ${owner}/${repo}`);

    writeOutput("result", JSON.stringify(result));
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
