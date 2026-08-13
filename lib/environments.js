const { github } = require("./client");

async function upsertEnvironment({ owner, repo, environmentName }) {
    const response = await github(
        `/repos/${owner}/${repo}/environments/${environmentName}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        }
    );

    const text = await response.text();

    return text ? JSON.parse(text) : {};
}

module.exports = {
    upsertEnvironment
};
