const normalizeFilterValue = (value) => {
  if (!value || typeof value !== 'string') return value;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
};

const buildCatalogFilters = (filter) => {
  if (!filter) return [];

  const catalogFilters = [];

  if (filter.categoryUrlKey) {
    catalogFilters.push({
      attribute: 'categoryPath',
      in: [filter.categoryUrlKey],
    });
  }

  if (filter.facets && typeof filter.facets === 'object') {
    Object.entries(filter.facets).forEach(([urlKey, value]) => {
      if (!value || (Array.isArray(value) && value.length === 0)) return;

      const attributeCode = urlKeyToAttributeCode(urlKey);

      if (attributeCode === 'price') {
        if (typeof value === 'string' && value.includes('-')) {
          const [min, max] = value.split('-').map((v) => parseFloat(v));
          catalogFilters.push({
            attribute: attributeCode,
            range: { from: min || 0, to: max || 999999 },
          });
        } else if (Array.isArray(value) && value.length > 0) {
          const [min, max] = value[0].split('-').map((v) => parseFloat(v));
          catalogFilters.push({
            attribute: attributeCode,
            range: { from: min || 0, to: max || 999999 },
          });
        }
      } else if (attributeCode === 'cs_manufacturer' || attributeCode === 'manufacturer') {
        const normalizedValue = Array.isArray(value)
          ? value.map((v) => normalizeFilterValue(v))
          : normalizeFilterValue(value);

        catalogFilters.push({
          attribute: attributeCode,
          in: Array.isArray(normalizedValue) ? normalizedValue : [normalizedValue],
        });
      } else {
        catalogFilters.push({
          attribute: attributeCode,
          in: Array.isArray(value) ? value : [value],
        });
      }
    });
  }

  return catalogFilters;
};

const buildLiveSearchFilters = (filter) => {
  if (!filter) return [];

  const searchFilters = [];

  if (filter.categoryUrlKey) {
    searchFilters.push({
      attribute: 'categories',
      in: [filter.categoryUrlKey],
    });
  }

  if (filter.facets && typeof filter.facets === 'object') {
    Object.entries(filter.facets).forEach(([urlKey, value]) => {
      if (!value || (Array.isArray(value) && value.length === 0)) return;

      const attributeCode = urlKeyToAttributeCode(urlKey);

      if (attributeCode === 'price') {
        if (typeof value === 'string' && value.includes('-')) {
          const [min, max] = value.split('-').map((v) => parseFloat(v));
          searchFilters.push({
            attribute: attributeCode,
            range: { from: min || 0, to: max || 999999 },
          });
        } else if (Array.isArray(value) && value.length > 0) {
          const [min, max] = value[0].split('-').map((v) => parseFloat(v));
          searchFilters.push({
            attribute: attributeCode,
            range: { from: min || 0, to: max || 999999 },
          });
        }
      } else if (attributeCode === 'cs_manufacturer' || attributeCode === 'manufacturer') {
        const normalizedValue = Array.isArray(value)
          ? value.map((v) => normalizeFilterValue(v))
          : normalizeFilterValue(value);

        searchFilters.push({
          attribute: attributeCode,
          in: Array.isArray(normalizedValue) ? normalizedValue : [normalizedValue],
        });
      } else {
        searchFilters.push({
          attribute: attributeCode,
          in: Array.isArray(value) ? value : [value],
        });
      }
    });
  }

  return searchFilters;
};

const buildPageFilters = (categoryUrlKey, pageFilter, service = 'catalog') => {
  const filters = [];

  if (categoryUrlKey) {
    filters.push({
      attribute: service === 'search' ? 'categories' : 'categoryPath',
      in: [categoryUrlKey],
    });
  }

  const additionalFilters =
    service === 'search'
      ? buildLiveSearchFilters(pageFilter || {})
      : buildCatalogFilters(pageFilter || {});

  const nonCategoryFilters = additionalFilters.filter(
    (f) => f.attribute !== 'categories' && f.attribute !== 'categoryPath'
  );

  return [...filters, ...nonCategoryFilters];
};

const mapSortAttribute = (attribute, service) => {
  const sortMap = {
    PRICE: 'price',
    NAME: 'name',
    POSITION: 'position',
    RELEVANCE: 'relevance',
  };

  const mapped = sortMap[attribute] || attribute.toLowerCase();

  if (service === 'catalog' && mapped === 'relevance') {
    return 'position';
  }

  return mapped;
};

const buildSort = (sort, service = 'catalog') => {
  if (!sort) return null;

  return {
    attribute: mapSortAttribute(sort.attribute, service),
    direction: sort.direction || 'ASC',
  };
};

module.exports = {
  normalizeFilterValue,
  buildCatalogFilters,
  buildLiveSearchFilters,
  buildPageFilters,
  mapSortAttribute,
  buildSort,
};
