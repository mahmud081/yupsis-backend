export function getPagination(query: any, defaultLimit = 20) {
  const page = Math.max(parseInt(query.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(query.limit || String(defaultLimit), 10), 1), 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}
