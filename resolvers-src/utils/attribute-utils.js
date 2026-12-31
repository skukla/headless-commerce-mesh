const findAttributeValue = (attributes, name) => {
  if (!attributes || !Array.isArray(attributes)) return null;

  let attr = attributes.find((a) => a.name === name);

  if (!attr) {
    attr = attributes.find((a) => a.name === `cs_${name}`);
  }

  if (!attr && name.startsWith('cs_')) {
    const nameWithoutPrefix = name.substring(3);
    attr = attributes.find((a) => a.name === nameWithoutPrefix);
  }

  return attr?.value || null;
};

const extractAttributes = (attributes, names) => {
  const result = {};

  if (!attributes || !names) return result;

  names.forEach((name) => {
    result[name] = findAttributeValue(attributes, name);
  });

  return result;
};

const extractVariantOptions = (options) => {
  const variantOptions = {};

  if (!options || !Array.isArray(options)) {
    return variantOptions;
  }

  options.forEach((option) => {
    if (!option.id) return;

    const cleanOptionName = option.id.startsWith('cs_')
      ? attributeCodeToUrlKey(option.id)
      : option.id;

    if (cleanOptionName === 'color' && option.values) {
      variantOptions.colors = option.values.map((v) => ({
        name: v.title || v.value,
        hex: v.value || getColorHex(v.title) || '#000000',
      }));
    } else if (option.values) {
      variantOptions[cleanOptionName] = option.values.map((v) => v.title || v.value);
    }
  });

  return variantOptions;
};

const getColorHex = (colorName) => {
  if (!colorName) return '#808080';

  const colorMap = {
    black: '#000000',
    white: '#FFFFFF',
    red: '#FF0000',
    green: '#008000',
    blue: '#0000FF',
    yellow: '#FFFF00',
    orange: '#FFA500',
    purple: '#800080',
    pink: '#FFC0CB',
    brown: '#A52A2A',
    gray: '#808080',
    grey: '#808080',

    silver: '#C0C0C0',
    gold: '#FFD700',
    'rose gold': '#B76E79',
    bronze: '#CD7F32',
    copper: '#B87333',

    'space gray': '#4A4A4A',
    'space grey': '#4A4A4A',
    midnight: '#003366',
    graphite: '#41424C',
    starlight: '#F9F6EF',

    navy: '#000080',
    teal: '#008080',
    turquoise: '#40E0D0',
    coral: '#FF7F50',
    lavender: '#E6E6FA',
    mint: '#98FF98',
    cream: '#FFFDD0',
    beige: '#F5F5DC',
  };

  return colorMap[colorName.toLowerCase()] || '#808080';
};

const ensureHttpsUrl = (url) => {
  if (!url || typeof url !== 'string') return url;

  if (url.startsWith('//')) {
    return 'https:' + url;
  }

  if (url.startsWith('http://')) {
    return url.replace('http://', 'https://');
  }

  return url;
};

const isInStock = (product) => {
  if (product.inStock !== undefined) return product.inStock;

  if (product.in_stock !== undefined) return product.in_stock;

  if (product.productView?.inStock !== undefined) return product.productView.inStock;

  if (product.stock_status) {
    return product.stock_status.toLowerCase() === 'in_stock';
  }

  return true;
};

const extractManufacturer = (product) => {
  if (product.manufacturer) return product.manufacturer;

  if (product.productView?.manufacturer) return product.productView.manufacturer;

  const fromAttributes = findAttributeValue(
    product.attributes || product.productView?.attributes,
    'manufacturer'
  );

  return fromAttributes || null;
};

const extractSku = (product) => {
  return product.sku || product.productView?.sku || product.product?.sku || '';
};

const extractName = (product) => {
  return product.name || product.productView?.name || product.product?.name || '';
};

const extractUrlKey = (product) => {
  return (
    product.urlKey ||
    product.url_key ||
    product.productView?.urlKey ||
    product.productView?.url_key ||
    product.product?.urlKey ||
    product.product?.url_key ||
    ''
  );
};

const attributesToObject = (attributes) => {
  if (!attributes || !Array.isArray(attributes)) return {};

  return attributes.reduce((acc, attr) => {
    if (attr.name) {
      const key = attr.name.startsWith('cs_') ? attributeCodeToUrlKey(attr.name) : attr.name;
      acc[key] = attr.value;
    }
    return acc;
  }, {});
};

module.exports = {
  findAttributeValue,
  extractAttributes,
  extractVariantOptions,
  getColorHex,
  ensureHttpsUrl,
  isInStock,
  extractManufacturer,
  extractSku,
  extractName,
  extractUrlKey,
  attributesToObject,
};
