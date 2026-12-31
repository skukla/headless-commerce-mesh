const DEFAULT_HEADER_NAV_ITEMS = 6;
const DEFAULT_FOOTER_NAV_ITEMS = 4;

const getNavigationByType = (categories, type, maxItems) => {
  const limit =
    maxItems || (type === 'FOOTER' ? DEFAULT_FOOTER_NAV_ITEMS : DEFAULT_HEADER_NAV_ITEMS);

  return filterForNavigation(categories, limit);
};

const executeCategoryNavigation = async (context, args) => {
  const result = await context.CommerceGraphQL.Query.Commerce_categoryList({
    root: {},
    args: {
      filters: {},
    },
    context,
    selectionSet: `{
      id
      uid
      name
      url_path
      url_key
      include_in_menu
      is_active
      level
      position
      product_count
      parent_id
      children {
        id
        uid
        name
        url_path
        url_key
        include_in_menu
        is_active
        level
        position
        product_count
        children {
          id
          uid
          name
          url_path
          url_key
          include_in_menu
          is_active
          level
          position
          product_count
        }
      }
    }`,
  });

  const transformed = result?.map(transformCategory).filter(Boolean) || [];

  return getNavigationByType(transformed, args.type, args.maxItems);
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_categoryNavigation: {
        resolve: async (_root, args, context, _info) => {
          try {
            const navigation = await executeCategoryNavigation(context, args);

            const headerNav = navigation.slice(0, 5).map((cat) => ({
              href: cat.href,
              label: cat.label,
              category: cat.urlKey,
            }));

            const footerNav = navigation.slice(0, 8).map((cat) => ({
              href: cat.href,
              label: cat.label,
            }));

            return {
              items: navigation || [],
              headerNav: headerNav || [],
              footerNav: footerNav || [],
            };
          } catch (error) {
            context.logger.error(`Category nav error: ${error.message?.substring(0, 63)}`);
            return {
              items: [],
              headerNav: [],
              footerNav: [],
            };
          }
        },
      },
    },
  },
};
