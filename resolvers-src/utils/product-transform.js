const transformProductToCard = (product) => {
  if (!product) return null;

  const isComplex =
    product.__typename === 'Catalog_ComplexProductView' ||
    product.__typename === 'Search_ComplexProductView';

  const regularPrice = extractPriceValue(product, 'regular', isComplex);
  const finalPrice = extractPriceValue(product, 'final', isComplex);

  const manufacturer = findAttributeValue(product.attributes, 'manufacturer');

  const onSale = isOnSale(regularPrice, finalPrice);
  const discountPercent = calculateDiscountPercent(regularPrice, finalPrice);

  const variantOptions = extractVariantOptions(product.options);

  const configurableOptions = transformConfigurableOptions(product.options);

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    urlKey: product.urlKey || '',

    manufacturer: manufacturer || null,
    price: formatPrice(finalPrice),
    priceValue: finalPrice || 0,
    originalPrice: onSale ? formatPrice(regularPrice) : null,
    originalPriceValue: onSale ? regularPrice : null,
    discountPercent,
    inStock: product.inStock !== undefined ? product.inStock : true,

    ...extractSemanticImages(product.media_gallery || product.images, product.name),

    ...variantOptions,

    configurable_options: configurableOptions,
  };
};

const transformLiveSearchProducts = (items) => {
  if (!items || !Array.isArray(items)) return [];

  return items.map((item) => transformProductToCard(item.productView)).filter(Boolean);
};

const transformCatalogProducts = (items) => {
  if (!items || !Array.isArray(items)) return [];

  return items
    .map((item) => {
      const product = item.productView || item.product || item;
      return transformProductToCard(product);
    })
    .filter(Boolean);
};

const transformProductDetail = (product) => {
  if (!product) return null;

  const card = transformProductToCard(product);
  if (!card) return null;

  return {
    ...card,
    description: product.description?.html || product.description || '',
    shortDescription: product.short_description?.html || product.short_description || '',

    images: (product.images || []).map((img) => ({
      url: ensureHttpsUrl(img.url),
      label: img.label || product.name,
      position: img.position || 0,
    })),

    metaTitle: product.meta_title || product.name,
    metaDescription: product.meta_description || product.short_description,
    metaKeywords: product.meta_keywords || '',

    attributes: (product.attributes || []).reduce((acc, attr) => {
      const key = attributeCodeToUrlKey(attr.name);
      acc[key] = attr.value;
      return acc;
    }, {}),

    categories: product.categories || [],

    relatedProducts: product.related_products || [],
    crossSellProducts: product.crosssell_products || [],
    upSellProducts: product.upsell_products || [],
  };
};

const createEmptyProductCard = (message = '') => {
  return {
    id: '',
    sku: '',
    name: message || 'Product not available',
    urlKey: '',
    manufacturer: null,
    price: '$0.00',
    originalPrice: null,
    discountPercent: null,
    inStock: false,
    image: null,
    memory: [],
    colors: [],
  };
};

const mergeProducts = (primaryProducts, secondaryProducts, matchKey = 'sku') => {
  if (!primaryProducts || !Array.isArray(primaryProducts)) return secondaryProducts || [];
  if (!secondaryProducts || !Array.isArray(secondaryProducts)) return primaryProducts;

  const secondaryMap = new Map(secondaryProducts.map((p) => [p[matchKey], p]));

  return primaryProducts.map((primary) => {
    const secondary = secondaryMap.get(primary[matchKey]);
    if (secondary) {
      return { ...secondary, ...primary };
    }
    return primary;
  });
};

const extractProductPricing = (productData, isComplex) => {
  const regularPrice = isComplex
    ? productData.priceRange?.minimum?.regular?.amount?.value
    : productData.price?.regular?.amount?.value;
  const finalPrice = isComplex
    ? productData.priceRange?.minimum?.final?.amount?.value
    : productData.price?.final?.amount?.value;

  const onSale = isOnSale(regularPrice, finalPrice);
  const discountPercent = calculateDiscountPercent(regularPrice, finalPrice);

  const manufacturer = productData.attributes?.find(
    (attr) => attr.name === 'manufacturer' || attr.name === 'cs_manufacturer'
  )?.value;

  return {
    price: formatPrice(finalPrice),
    priceValue: finalPrice || 0,
    originalPrice: onSale ? formatPrice(regularPrice) : null,
    originalPriceValue: onSale ? regularPrice : null,
    discountPercent,
    manufacturer: manufacturer || null,
  };
};

const transformProductImages = (images, productName) => {
  return (images || []).map((image, index) => ({
    url: ensureHttpsUrl(image.url),
    altText: image.label || productName || '',
    type: index === 0 ? 'image' : 'thumbnail',
  }));
};

const extractSemanticImages = (mediaGallery, productName) => {
  if (!mediaGallery || !Array.isArray(mediaGallery)) {
    return { image: null, thumbnail: null, gallery: [] };
  }

  const baseImage = mediaGallery.find((img) => img.role === 'base') || mediaGallery[0];
  const thumbnailImage = mediaGallery.find((img) => img.role === 'thumbnail');

  const galleryImages = mediaGallery.filter(
    (img) => img.role !== 'base' && img.role !== 'thumbnail' && img !== baseImage
  );

  const createImageObject = (img) => {
    if (!img) return null;
    return {
      url: ensureHttpsUrl(img.url),
      altText: img.label || productName || '',
    };
  };

  return {
    image: createImageObject(baseImage),
    thumbnail: createImageObject(thumbnailImage),
    gallery: galleryImages.map((img) => createImageObject(img)).filter(Boolean),
  };
};

const getCartImage = (mediaGallery, productName) => {
  const semanticImages = extractSemanticImages(mediaGallery, productName);

  return semanticImages.thumbnail || semanticImages.image;
};

const transformProductAttributes = (attributes) => {
  return (attributes || []).map((attr) => ({
    key: attr.name || '',
    label: attr.label || attr.name || '',
    value: attr.value || '',
    type: 'text',
  }));
};

const transformConfigurableOptions = (options) => {
  return (options || []).map((option) => ({
    label: option.title || option.label || '',
    attribute_code: option.id || '',
    values: (option.values || []).map((value) => ({
      label: value.title || value.label || '',
      value: value.value || '',
      swatch_data: value.swatch_data
        ? {
            type: value.swatch_data.type || 'color',
            value: value.swatch_data.value || value.value || '',
          }
        : null,
    })),
  }));
};

const transformProductVariants = (commerceVariants, configurable_options) => {
  return commerceVariants.map((variant) => {
    const variantProduct = variant.product;
    const variantRegularPrice = variantProduct?.price_range?.minimum_price?.regular_price?.value;
    const variantFinalPrice =
      variantProduct?.price_range?.minimum_price?.final_price?.value || variantRegularPrice;

    const attributes = {};
    if (variant.attributes && Array.isArray(variant.attributes)) {
      variant.attributes.forEach((attr) => {
        if (attr.code && attr.label) {
          if (attr.code === 'cs_color') {
            const colorOption = configurable_options.find(
              (opt) => opt.attribute_code === 'cs_color'
            );
            const colorValue = colorOption?.values.find((val) => val.label === attr.label);
            attributes[attr.code] = colorValue?.value || attr.label;
          } else {
            attributes[attr.code] = attr.label;
          }
        }
      });
    }

    return {
      id: variantProduct?.sku || '',
      sku: variantProduct?.sku || '',
      attributes,
      price: formatPrice(variantFinalPrice),
      priceValue: variantFinalPrice || 0,
      originalPrice:
        variantRegularPrice && variantFinalPrice && variantRegularPrice > variantFinalPrice
          ? formatPrice(variantRegularPrice)
          : null,
      originalPriceValue:
        variantRegularPrice && variantFinalPrice && variantRegularPrice > variantFinalPrice
          ? variantRegularPrice
          : null,
      inStock: variantProduct?.stock_status === 'IN_STOCK',
      stockLevel: null,
      image: variantProduct?.image
        ? {
            url: ensureHttpsUrl(variantProduct.image.url),
            altText: variantProduct.image.label || `${variantProduct.sku} variant`,
          }
        : null,
    };
  });
};

const generateProductBreadcrumbs = (attributes, productData) => {
  let categoryName = 'Products';
  let categoryPath = '/products';

  if (attributes && attributes.length > 0) {
    const productFamily = attributes.find((attr) => attr.key === 'cs_product_family');
    if (productFamily && productFamily.value) {
      categoryName = productFamily.value;
      categoryPath = `/${categoryName.toLowerCase()}`;
    }
  }

  return {
    items: [
      { name: categoryName, urlPath: categoryPath },
      { name: productData.name || '', urlPath: `/products/${productData.urlKey}` },
    ],
  };
};

module.exports = {
  transformProductToCard,
  transformLiveSearchProducts,
  transformCatalogProducts,
  transformProductDetail,
  createEmptyProductCard,
  mergeProducts,
  extractProductPricing,
  transformProductImages,
  extractSemanticImages,
  getCartImage,
  transformProductAttributes,
  transformConfigurableOptions,
  transformProductVariants,
  generateProductBreadcrumbs,
};
