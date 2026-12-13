'use strict';

const { handleSession } = require('./lib/server');

module.exports = function (req, res) {
  return handleSession(req, res);
};
