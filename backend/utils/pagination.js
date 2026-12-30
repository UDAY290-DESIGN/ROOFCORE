const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_PUBLIC_SERVICE_OFFSET = 100000;

function parsePositiveInteger(value, fallback, label) {
  if (value === undefined) return { value: fallback };
  if (typeof value !== "string" || !/^[1-9]\d*$/u.test(value)) {
    return { error: `${label} must be a positive whole number.` };
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    return { error: `${label} is outside the supported range.` };
  }
  return { value: parsed };
}

function parsePagination(query, { defaultPageSize = DEFAULT_PAGE_SIZE, maxPageSize = MAX_PAGE_SIZE, maxOffset = Infinity } = {}) {
  const page = parsePositiveInteger(query.page, 1, "Page");
  if (page.error) return page;

  const pageSize = parsePositiveInteger(query.pageSize, defaultPageSize, "Page size");
  if (pageSize.error) return pageSize;
  if (pageSize.value > maxPageSize) {
    return { error: `Page size cannot exceed ${maxPageSize}.` };
  }

  const offset = (page.value - 1) * pageSize.value;
  if (Number.isFinite(maxOffset)) {
    if (!Number.isSafeInteger(offset)) return { error: "Page is outside the supported range." };
    if (offset > maxOffset) return { error: `Page offset cannot exceed ${maxOffset}.` };
    return { page: page.value, pageSize: pageSize.value, offset };
  }

  return { page: page.value, pageSize: pageSize.value };
}

module.exports = { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, MAX_PUBLIC_SERVICE_OFFSET, parsePagination };
