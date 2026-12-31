const shouldUseLiveSearch = (args) => {
  return args.phrase && args.phrase.trim() !== '';
};

const mapSortForCatalog = (sort) => {
  if (!sort) return null;

  if (sort.attribute === 'RELEVANCE') return null;

  const attributeMap = {
    PRICE: 'price',
    NAME: 'name',
  };

  const fieldName = attributeMap[sort.attribute];
  if (!fieldName) return null;

  return {
    attribute: fieldName,
    direction: sort.direction || 'DESC',
  };
};

const mapSortForLiveSearch = (sort) => {
  if (!sort) return [];

  const attributeMap = {
    PRICE: 'price',
    NAME: 'name',
    RELEVANCE: 'relevance',
  };

  const fieldName = attributeMap[sort.attribute];
  if (!fieldName) return [];

  return [
    {
      attribute: fieldName,
      direction: sort.direction || 'DESC',
    },
  ];
};

const executeSearchMode = async (context, args) => {
  const liveSearchFilters = buildLiveSearchFilters(args.filter);
  const catalogFilters = buildCatalogFilters(args.filter);

  const [liveSearchResult, catalogResult] = await Promise.all([
    context.LiveSearchSandbox.Query.Search_productSearch({
      root: {},
      args: {
        phrase: args.phrase || '',
        filter: liveSearchFilters,
        page_size: args.limit || 24,
        current_page: args.page || 1,
        sort: mapSortForLiveSearch(args.sort),
      },
      context,
      selectionSet: `{
        items {
          product { sku }
          productView { sku }
        }
        total_count
        page_info { current_page page_size total_pages }
      }`,
    }),

    context.CatalogServiceSandbox.Query.Catalog_productSearch({
      root: {},
      args: {
        phrase: args.phrase || '',
        filter: catalogFilters,
        page_size: args.limit || 24,
        current_page: args.page || 1,
        sort: mapSortForCatalog(args.sort),
      },
      context,
      selectionSet: `{
        items {
          productView {
            __typename
            id name sku urlKey inStock
            images(roles: ["small_image"]) { url label }
            attributes { name value }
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
            }
          }
        }
      }`,
    }),
  ]);

  const orderedSkus = [];
  liveSearchResult?.items?.forEach((item) => {
    const sku = item.productView?.sku || item.product?.sku;
    if (sku) orderedSkus.push(sku);
  });

  const productMap = new Map();
  catalogResult?.items?.forEach((item) => {
    if (item.productView?.sku) {
      productMap.set(item.productView.sku, item.productView);
    }
  });

  let items = orderedSkus
    .map((sku) => productMap.get(sku))
    .filter(Boolean)
    .map(transformProductToCard);

  if (args.filter?.onSaleOnly) {
    items = items.filter((item) => item.discountPercent > 0);
  }

  return {
    items,
    pageInfo: liveSearchResult?.page_info,
    totalCount: args.filter?.onSaleOnly ? items.length : liveSearchResult?.total_count || 0,
  };
};

const executeCatalogMode = async (context, args) => {
  const result = await context.CatalogServiceSandbox.Query.Catalog_productSearch({
    root: {},
    args: {
      phrase: '',
      filter: buildCatalogFilters(args.filter),
      page_size: args.limit || 24,
      current_page: args.page || 1,
      sort: mapSortForCatalog(args.sort),
    },
    context,
    selectionSet: `{
      total_count
      page_info { current_page page_size total_pages }
      items {
        productView {
          __typename
          id name sku urlKey inStock
          images(roles: ["small_image"]) { url label }
          attributes { name value }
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
                  title value
                }
              }
            }
          }
        }
      }
    }`,
  });

  let items =
    result?.items?.map((item) => transformProductToCard(item.productView)).filter(Boolean) || [];

  if (args.filter?.onSaleOnly) {
    items = items.filter((item) => item.discountPercent > 0);
  }

  return {
    items,
    pageInfo: result?.page_info,
    totalCount: args.filter?.onSaleOnly ? items.length : result?.total_count || 0,
  };
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_productCards: {
        resolve: async (_root, args, context, _info) => {
          try {
            const useSearch = shouldUseLiveSearch(args);

            const result = useSearch
              ? await executeSearchMode(context, args)
              : await executeCatalogMode(context, args);

            const currentPage = result.pageInfo?.current_page || args.page || 1;
            const totalPages = result.pageInfo?.total_pages || 1;

            return {
              items: result.items || [],
              totalCount: result.totalCount,
              hasMoreItems: currentPage < totalPages,
              currentPage: currentPage,
              page_info: {
                current_page: currentPage,
                page_size: result.pageInfo?.page_size || args.limit || 24,
                total_pages: totalPages,
              },
            };
          } catch (error) {
            context.logger.error(`Product cards error: ${error.message?.substring(0, 60)}`);
            throw error;
          }
        },
      },
    },
  },
};
