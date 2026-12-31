const mappingConfig = require('../../config/facet-mappings.json');

function attributeCodeToUrlKey(attributeCode) {
  if (mappingConfig.mappings[attributeCode]) {
    return mappingConfig.mappings[attributeCode];
  }

  let urlKey = attributeCode;

  mappingConfig.defaults.removePrefix.forEach((prefix) => {
    if (urlKey.startsWith(prefix)) {
      urlKey = urlKey.substring(prefix.length);
    }
  });

  if (mappingConfig.defaults.replaceUnderscore) {
    urlKey = urlKey.replace(/_/g, '-');
  }

  if (mappingConfig.defaults.toLowerCase) {
    urlKey = urlKey.toLowerCase();
  }

  return urlKey;
}

function urlKeyToAttributeCode(urlKey) {
  for (const [attributeCode, mappedKey] of Object.entries(mappingConfig.mappings)) {
    if (mappedKey === urlKey) {
      return attributeCode;
    }
  }

  const withUnderscores = urlKey.replace(/-/g, '_');

  return withUnderscores;
}

function mapUrlFiltersToAttributeCodes(urlFilters) {
  if (!urlFilters || typeof urlFilters !== 'object') {
    return {};
  }

  const mappedFilters = {};

  Object.entries(urlFilters).forEach(([urlKey, value]) => {
    const attributeCode = urlKeyToAttributeCode(urlKey);
    mappedFilters[attributeCode] = value;
  });

  return mappedFilters;
}

function transformFacet(facet) {
  const urlKey = attributeCodeToUrlKey(facet.attribute);

  return {
    title: facet.title || urlKey,
    key: urlKey,
    attributeCode: facet.attribute,
    type: facet.type === 'SCALAR' ? 'checkbox' : 'radio',
    options:
      facet.buckets?.map((bucket) => ({
        id: bucket.title,
        name: bucket.title,
        count: bucket.count || 0,
      })) || [],
  };
}

module.exports = {
  attributeCodeToUrlKey,
  urlKeyToAttributeCode,
  mapUrlFiltersToAttributeCodes,
  transformFacet,
};
