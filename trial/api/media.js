'use strict';

const { handleMedia } = require('./lib/server');

module.exports = function (req, res) {
  return handleMedia(req, res);
};
