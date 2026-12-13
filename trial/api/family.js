'use strict';

const { handleFamily } = require('./lib/server');

module.exports = function (req, res) {
  return handleFamily(req, res);
};
