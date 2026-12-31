const queryProductVariants = async (context, sku) => {
  try {
    const result = await context.CommerceGraphQL.Query.Commerce_products({
      root: {},
      args: {
        filter: { sku: { eq: sku } },
      },
      context,
      selectionSet: `{
        items {
          sku
          ... on ConfigurableProduct {
            variants {
              product {
                sku
                name
                price_range {
                  minimum_price {
                    regular_price { value }
                    final_price { value }
                  }
                }
                image { url label }
                stock_status
              }
              attributes {
                code
                label
                value_index
              }
            }
          }
        }
      }`,
    });

    return result?.items?.[0]?.variants || [];
  } catch (error) {
    context.logger.warn(`Fetch variants failed: ${error.message?.substring(0, 65)}`);
    return [];
  }
};

const queryProductDetailByUrlKey = async (context, urlKey) => {
  return await context.CatalogServiceSandbox.Query.Catalog_productSearch({
    root: {},
    args: {
      phrase: '',
      filter: [
        {
          attribute: 'url_key',
          in: [urlKey],
        },
      ],
      page_size: 1,
      current_page: 1,
    },
    context,
    selectionSet: `{
      items {
        productView {
          __typename
          id name sku urlKey inStock stockLevel
          description shortDescription
          images(roles: ["small_image"]) { url label }
          attributes { name label value }
          ... on Catalog_SimpleProductView {
            price {
              regular { amount { value } }
              final { amount { value } }
            }
          }
          ... on Catalog_ComplexProductView {
            priceRange {
              minimum {
                regular { amount { value } }
                final { amount { value } }
              }
            }
            options {
              id
              title
              values {
                ... on Catalog_ProductViewOptionValueSwatch {
                  title
                  value
                }
              }
            }
            variants {
              product {
                sku
                name
                inStock
                stockLevel
                images(roles: ["small_image"]) { url label }
                price {
                  regular { amount { value } }
                  final { amount { value } }
                }
              }
              attributes { code label }
            }
          }
        }
      }
    }`,
  });
};

const queryBreadcrumbs = async (context, product) => {
  try {
    const categories = await queryProductCategories(context, product);

    if (!categories || categories.length === 0) {
      return {
        items: [
          { name: 'Products', urlPath: '/products' },
          { name: product.name, urlPath: `/products/${product.urlKey}` },
        ],
      };
    }

    const category = categories[0];

    return {
      items: [
        { name: category.name, urlPath: `/${category.url_path}` },
        { name: product.name, urlPath: `/${product.urlKey}` },
      ],
    };
  } catch (error) {
    context.logger.warn(`Fetch breadcrumbs failed: ${error.message?.substring(0, 62)}`);
    const attributes = transformProductAttributes(product.attributes); // eslint-disable-line no-undef
    return generateProductBreadcrumbs(attributes, product); // eslint-disable-line no-undef
  }
};

const queryProductCategories = async (context, product) => {
  try {
    const result = await context.CommerceGraphQL.Query.Commerce_products({
      root: {},
      args: {
        filter: { sku: { eq: product.sku } },
      },
      context,
      selectionSet: `{
        items {
          categories {
            id
            name
            url_key
            url_path
            level
          }
        }
      }`,
    });

    const productCategories = result?.items?.[0]?.categories || [];

    return productCategories.filter((cat) => cat.level > 1).sort((a, b) => a.level - b.level);
  } catch (error) {
    context.logger.warn(`Fetch categories failed: ${error.message?.substring(0, 62)}`);
    return [];
  }
};

const transformProduct = async (product, commerceVariants = [], context) => {
  if (!product) return null;

  const productData = product.productView || product;
  const isComplex =
    productData.__typename === 'Catalog_ComplexProductView' ||
    productData.__typename === 'Search_ComplexProductView';

  const pricing = extractProductPricing(productData, isComplex); // eslint-disable-line no-undef
  const images = transformProductImages(productData.images, productData.name); // eslint-disable-line no-undef
  // eslint-disable-next-line no-undef
  const semanticImages = extractSemanticImages(
    productData.media_gallery || productData.images,
    productData.name
  );
  const attributes = transformProductAttributes(productData.attributes); // eslint-disable-line no-undef
  const configurable_options = transformConfigurableOptions(productData.options); // eslint-disable-line no-undef
  const variants = transformProductVariants(commerceVariants, configurable_options); // eslint-disable-line no-undef

  const breadcrumbs = context
    ? await queryBreadcrumbs(context, productData)
    : generateProductBreadcrumbs(attributes, productData); // eslint-disable-line no-undef

  return {
    id: productData.id || '',
    sku: productData.sku || '',
    name: productData.name || '',
    urlKey: productData.urlKey || '',
    description: productData.description || '',
    shortDescription: productData.shortDescription || '',
    inStock: productData.inStock || false,
    stockLevel: productData.stockLevel || null,

    ...pricing,
    ...semanticImages,
    images,
    attributes,
    breadcrumbs,
    configurable_options,
    variants,
  };
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_productDetail: {
        resolve: async (_root, args, context, _info) => {
          try {
            const { urlKey } = args;

            const productResult = await queryProductDetailByUrlKey(context, urlKey);

            if (!productResult?.items?.length || !productResult.items[0]?.productView) {
              return null;
            }

            const product = productResult.items[0].productView;

            let commerceVariants = [];
            if (
              (product.__typename === 'Catalog_ComplexProductView' ||
                product.__typename === 'Search_ComplexProductView') &&
              product.sku
            ) {
              commerceVariants = await queryProductVariants(context, product.sku);
            }

            return await transformProduct(product, commerceVariants, context);
          } catch (error) {
            context.logger.error(`Product detail error: ${error.message?.substring(0, 60)}`);
            throw error;
          }
        },
      },
    },
  },
};
