const transformFacet = (facet) => {
  if (!facet) return null;

  const originalAttribute = facet.attribute;
  const urlKey = attributeCodeToUrlKey(facet.attribute);

  const title = facet.title || urlKey;

  const facetType = determineFacetType(urlKey, facet);

  return {
    key: urlKey,
    attributeCode: originalAttribute,
    title: title,
    type: facetType,
    options: transformFacetOptions(facet.buckets || [], urlKey),
  };
};

const transformFacets = (facets) => {
  if (!facets || !Array.isArray(facets)) return [];

  return facets.map(transformFacet).filter((facet) => facet && facet.options.length > 0);
};

const transformFacetOptions = (buckets, urlKey) => {
  if (!buckets || !Array.isArray(buckets)) return [];

  return buckets.map((bucket) => {
    if (urlKey === 'price' && bucket.title) {
      return transformPriceOption(bucket);
    }

    return {
      id: bucket.title || bucket.value || '',
      name: bucket.title || bucket.value || '',
      count: bucket.count || 0,
      value: bucket.value || bucket.title,
    };
  });
};

const transformPriceOption = (bucket) => {
  const match = bucket.title.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);

  if (match) {
    const min = parseFloat(match[1]);
    const max = parseFloat(match[2]);

    const formattedMin = formatPrice(min);
    const formattedMax = formatPrice(max);

    return {
      id: bucket.title,
      name: `${formattedMin} - ${formattedMax}`,
      count: bucket.count || 0,
      value: bucket.title,
      min: min,
      max: max,
    };
  }

  return {
    id: bucket.title,
    name: bucket.title,
    count: bucket.count || 0,
    value: bucket.title,
  };
};

const determineFacetType = (urlKey, facet) => {
  if (urlKey === 'price') {
    return facet.type === 'RANGE' ? 'range' : 'radio';
  }

  if (urlKey === 'rating' || urlKey === 'customer-rating') {
    return 'radio';
  }

  return 'checkbox';
};

const sortFacets = (facets) => {
  if (!facets || !Array.isArray(facets)) return [];

  const priority = {
    price: 1,
    manufacturer: 2,
    brand: 2,
    category: 3,
    color: 4,
    size: 5,
    memory: 6,
    storage: 6,
    rating: 7,
    'customer-rating': 7,
  };

  return facets.sort((a, b) => {
    const aPriority = priority[a.key] || 999;
    const bPriority = priority[b.key] || 999;

    if (aPriority !== bPriority) {
      return aPriority - bPriority;
    }

    return a.title.localeCompare(b.title);
  });
};

const getActiveFilters = (filter, facets) => {
  const active = [];

  if (!filter || !filter.facets) return active;

  Object.entries(filter.facets).forEach(([urlKey, value]) => {
    const facet = facets.find((f) => f.key === urlKey);
    if (!facet) return;

    if (Array.isArray(value)) {
      value.forEach((v) => {
        const option = facet.options.find((o) => o.value === v);
        if (option) {
          active.push({
            facetKey: urlKey,
            facetTitle: facet.title,
            value: v,
            label: option.name,
          });
        }
      });
    } else if (value) {
      const option = facet.options.find((o) => o.value === value);
      active.push({
        facetKey: urlKey,
        facetTitle: facet.title,
        value: value,
        label: option ? option.name : value,
      });
    }
  });

  return active;
};

const createFacetQueryParams = (filter) => {
  return {
    page_size: 1,
    current_page: 1,
    filter: filter || {},
  };
};

module.exports = {
  transformFacet,
  transformFacets,
  transformFacetOptions,
  transformPriceOption,
  determineFacetType,
  sortFacets,
  getActiveFilters,
  createFacetQueryParams,
};
