const handleRequest = require('../server');

module.exports = (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  const routePath = requestUrl.searchParams.get('path');

  if (routePath !== null) {
    requestUrl.searchParams.delete('path');
    req.url = `/api/${routePath}${requestUrl.search}`;
  }

  return handleRequest(req, res);
};
