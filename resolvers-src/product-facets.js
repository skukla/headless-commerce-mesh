const shouldUseLiveSearch = (args) => {
  return args.phrase && args.phrase.trim() !== '';
};

const executeLiveSearchFacets = async (context, args) => {
  const filters = buildLiveSearchFilters(args.filter);

  const result = await context.LiveSearchSandbox.Query.Search_productSearch({
    root: {},
    args: {
      phrase: args.phrase || '',
      filter: filters,
      page_size: 1,
      current_page: 1,
    },
    context,
    selectionSet: `{
      facets {
        attribute
        title
        type
        buckets {
          ... on Search_ScalarBucket {
            title
            count
          }
          ... on Search_RangeBucket {
            title
            count
          }
        }
      }
    }`,
  });

  return transformFacets(result?.facets);
};

const executeCatalogFacets = async (context, args) => {
  const filters = buildCatalogFilters(args.filter);

  const result = await context.CatalogServiceSandbox.Query.Catalog_productSearch({
    root: {},
    args: {
      phrase: '',
      filter: filters,
      page_size: 1,
      current_page: 1,
    },
    context,
    selectionSet: `{
      facets {
        attribute
        title
        type
        buckets {
          ... on Catalog_ScalarBucket {
            title
            count
          }
          ... on Catalog_RangeBucket {
            title
            count
          }
        }
      }
    }`,
  });

  return transformFacets(result?.facets);
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_productFacets: {
        resolve: async (_root, args, context, _info) => {
          try {
            const useSearch = shouldUseLiveSearch(args);

            const facets = useSearch
              ? await executeLiveSearchFacets(context, args)
              : await executeCatalogFacets(context, args);

            return {
              facets: facets || [],
            };
          } catch (error) {
            context.logger.error(`Product facets error: ${error.message?.substring(0, 60)}`);
            return { facets: [] };
          }
        },
      },
    },
  },
};
