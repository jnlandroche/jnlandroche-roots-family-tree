'use strict';

const { handleAction } = require('./lib/server');

module.exports = function (req, res) {
  return handleAction(req, res);
};
