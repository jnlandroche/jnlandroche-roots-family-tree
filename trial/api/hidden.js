'use strict';
/* Static family files must not be served. Routes send those URLs here. */
module.exports = function (req, res) {
  res.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive'
  });
  res.end('Not found');
};
