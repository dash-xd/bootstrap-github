const API = "https://api.github.com";

async function github(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
        ...options,
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${process.env.GH_TOKEN}`,
            "X-GitHub-Api-Version": "2022-11-28",
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        throw new Error(
            `${response.status} ${response.statusText}\n${await response.text()}`
        );
    }

    return response;
}

module.exports = {
    github
};
