const transformToSuggestion = (item) => {
  if (!item) return null;

  const product = item.product || {};
  const productView = item.productView || {};

  const sku = productView.sku || product.sku;
  const name = product.name || productView.name;

  const priceValue =
    productView.price?.final?.amount?.value ||
    productView.price?.regular?.amount?.value ||
    product.price?.regularPrice?.amount?.value;
  const price = formatPrice(priceValue);

  const imageUrl = productView.images?.[0]?.url || product.small_image?.url || product.image?.url;
  const image = ensureHttpsUrl(imageUrl);

  const id = productView.id || product.id || sku || name;

  const urlKey = productView.urlKey || product.url_key || product.urlKey || sku;

  return {
    id,
    name,
    sku,
    urlKey,
    price,
    image,
  };
};

const SUGGESTIONS_LIMIT = 5;

const executeSearchSuggestions = async (context, args) => {
  if (!args.phrase || args.phrase.trim().length < 2) {
    return [];
  }

  const result = await context.LiveSearchSandbox.Query.Search_productSearch({
    root: {},
    args: {
      phrase: args.phrase,
      page_size: SUGGESTIONS_LIMIT,
      current_page: 1,
    },
    context,
    selectionSet: `{
      items {
        product {
          sku
          name
          small_image {
            url
          }
        }
        productView {
          sku
          name
          inStock
          price {
            final {
              amount {
                value
              }
            }
            regular {
              amount {
                value
              }
            }
          }
          images {
            url
          }
        }
      }
    }`,
  });

  const suggestions = result?.items?.map(transformToSuggestion).filter(Boolean) || [];

  return suggestions;
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_searchSuggestions: {
        resolve: async (_root, args, context, _info) => {
          try {
            const suggestions = await executeSearchSuggestions(context, args);

            return {
              suggestions: suggestions || [],
            };
          } catch (error) {
            context.logger.error(`Search suggest error: ${error.message?.substring(0, 59)}`);
            return { suggestions: [] };
          }
        },
      },
    },
  },
};
