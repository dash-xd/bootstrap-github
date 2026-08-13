const {
    uploadSecret
} = require("./secrets");

const {
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable,
    batchUpsertVariables
} = require("./variables");

const {
    refreshAccessToken,
    InvalidRefreshTokenError,
    IncorrectClientCredentialsError
} = require("./refresh");

const {
    upsertEnvironment
} = require("./environments");

module.exports = {
    uploadSecret,
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable,
    batchUpsertVariables,
    refreshAccessToken,
    InvalidRefreshTokenError,
    IncorrectClientCredentialsError,
    upsertEnvironment
};
