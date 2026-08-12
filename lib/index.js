const {
    uploadSecret
} = require("./secrets");

const {
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable
} = require("./variables");

module.exports = {
    uploadSecret,
    listVariables,
    getVariable,
    createVariable,
    updateVariable,
    deleteVariable,
    upsertVariable
};
