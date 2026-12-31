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

const executeLiveSearchQuery = async (context, args) => {
  const filters = buildLiveSearchFilters(args.filter);

  const result = await context.LiveSearchSandbox.Query.Search_productSearch({
    root: {},
    args: {
      phrase: args.phrase || '',
      filter: filters,
      page_size: args.limit || 24,
      current_page: args.page || 1,
      sort: mapSortForLiveSearch(args.sort),
    },
    context,
    selectionSet: `{
      items {
        productView {
          __typename
          id name sku urlKey inStock
          images(roles: ["small_image"]) { url label }
          attributes { name value }
          ... on Search_SimpleProductView {
            price {
              regular { amount { value } }
              final { amount { value } }
            }
          }
          ... on Search_ComplexProductView {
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
                ... on Search_ProductViewOptionValueSwatch {
                  title
                  value
                }
              }
            }
          }
        }
      }
      total_count
      page_info { current_page page_size total_pages }
      facets {
        attribute
        title
        type
        buckets {
          ... on Search_ScalarBucket { title count }
          ... on Search_RangeBucket { title count }
        }
      }
    }`,
  });

  return {
    products:
      result?.items?.map((item) => transformProductToCard(item.productView)).filter(Boolean) || [],
    facets: transformFacets(result?.facets || []),
    pageInfo: result?.page_info,
    totalCount: result?.total_count || 0,
  };
};

const executeCatalogQuery = async (context, args) => {
  const filters = buildCatalogFilters(args.filter);

  const result = await context.CatalogServiceSandbox.Query.Catalog_productSearch({
    root: {},
    args: {
      phrase: '',
      filter: filters,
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
                  title value
                }
              }
            }
          }
        }
      }
      total_count
      page_info { current_page page_size total_pages }
      facets {
        attribute
        title
        type
        buckets {
          ... on Catalog_ScalarBucket { title count }
          ... on Catalog_RangeBucket { title count }
        }
      }
    }`,
  });

  return {
    products:
      result?.items?.map((item) => transformProductToCard(item.productView)).filter(Boolean) || [],
    facets: transformFacets(result?.facets || []),
    pageInfo: result?.page_info,
    totalCount: result?.total_count || 0,
  };
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_productSearchFilter: {
        resolve: async (_root, args, context, _info) => {
          try {
            const useSearch = args.phrase && args.phrase.trim() !== '';

            const result = useSearch
              ? await executeLiveSearchQuery(context, args)
              : await executeCatalogQuery(context, args);

            const currentPage = result.pageInfo?.current_page || args.page || 1;
            const totalPages = result.pageInfo?.total_pages || 1;

            return {
              products: {
                items: result.products || [],
                totalCount: result.totalCount,
                hasMoreItems: currentPage < totalPages,
                currentPage: currentPage,
                page_info: {
                  current_page: currentPage,
                  page_size: result.pageInfo?.page_size || args.limit || 24,
                  total_pages: totalPages,
                },
              },

              facets: {
                facets: result.facets || [],
                totalCount: result.totalCount,
              },

              totalCount: result.totalCount,
            };
          } catch (error) {
            context.logger.error(`Search filter error: ${error.message?.substring(0, 60)}`);
            return {
              products: {
                items: [],
                totalCount: 0,
                hasMoreItems: false,
                currentPage: 1,
                page_info: {
                  current_page: 1,
                  page_size: args.limit || 24,
                  total_pages: 0,
                },
              },
              facets: {
                facets: [],
                totalCount: 0,
              },
              totalCount: 0,
            };
          }
        },
      },
    },
  },
};
