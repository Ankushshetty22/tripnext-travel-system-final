const handleRequest = require('../server');

module.exports = (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  const routePathFromUrl = requestUrl.searchParams.get('path');
  const routePathFromQuery = req.query && req.query.path;
  const routePath = routePathFromUrl || routePathFromQuery;

  if (routePath !== undefined && routePath !== null) {
    const routeSegments = Array.isArray(routePath) ? routePath : [routePath];
    const query = new URLSearchParams(requestUrl.search);
    query.delete('path');

    if (req.query && typeof req.query === 'object') {
      for (const [key, value] of Object.entries(req.query)) {
        if (key === 'path' || value === undefined || value === null || query.has(key)) continue;
        const values = Array.isArray(value) ? value : [value];
        for (const item of values) query.append(key, String(item));
      }
    }

    const queryString = query.toString();
    req.url = `/api/${routeSegments.join('/')}${queryString ? `?${queryString}` : ''}`;
  }

  return handleRequest(req, res);
};
