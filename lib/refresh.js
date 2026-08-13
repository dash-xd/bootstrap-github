const TOKEN_URL = "https://github.com/login/oauth/access_token";

class InvalidRefreshTokenError extends Error {}
class IncorrectClientCredentialsError extends Error {}

async function refreshAccessToken({
    clientId,
    clientSecret,
    refreshToken
}) {
    const body = new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken
    });

    if (clientSecret) {
        body.set("client_secret", clientSecret);
    }

    const response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
    });

    if (!response.ok) {
        throw new Error(
            `github token refresh returned HTTP ${response.status}`
        );
    }

    const result = await response.json();

    switch (result.error) {
        case undefined:
        case null:
        case "":
            break;

        case "bad_refresh_token":
            throw new InvalidRefreshTokenError(
                "refresh token is invalid or expired"
            );

        case "incorrect_client_credentials":
            throw new IncorrectClientCredentialsError(
                "github rejected the client credentials for this refresh token"
            );

        default:
            throw new Error(
                `github authentication failed: ${result.error}: ${result.error_description || ""}`
            );
    }

    if (!result.access_token) {
        throw new Error(
            "github returned success without an access token"
        );
    }

    return result;
}

module.exports = {
    refreshAccessToken,
    InvalidRefreshTokenError,
    IncorrectClientCredentialsError
};
