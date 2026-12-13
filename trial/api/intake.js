'use strict';

const { handleIntake } = require('./lib/server');

module.exports = function (req, res) {
  return handleIntake(req, res);
};
