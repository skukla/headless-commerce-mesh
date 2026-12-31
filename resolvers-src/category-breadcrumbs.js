const transformBreadcrumb = (breadcrumb, _isLast = false) => {
  if (!breadcrumb) return null;

  const urlPath = breadcrumb.category_url_path || breadcrumb.url_path || '';

  return {
    categoryId: breadcrumb.category_id || null,
    name: breadcrumb.category_name || breadcrumb.name || '',
    urlPath: urlPath ? `/${urlPath}` : '/',
    level: breadcrumb.category_level || breadcrumb.level || 0,
  };
};

const buildBreadcrumbTrail = (category) => {
  const breadcrumbs = [];

  if (category) {
    if (category.breadcrumbs && Array.isArray(category.breadcrumbs)) {
      const parentCrumbs = category.breadcrumbs
        .map((crumb) => transformBreadcrumb(crumb, false))
        .filter(Boolean);

      breadcrumbs.push(...parentCrumbs);
    }

    if (category.name) {
      breadcrumbs.push({
        categoryId: category.id || category.uid || null,
        name: category.name,
        urlPath: category.url_path ? `/${category.url_path}` : '/',
        level: category.level || breadcrumbs.length,
      });
    }
  }

  return breadcrumbs;
};

const executeCategoryBreadcrumbs = async (context, args) => {
  if (!args.categoryUrlKey) {
    return [];
  }

  try {
    const result = await context.CommerceGraphQL.Query.Commerce_categoryList({
      root: {},
      args: {
        filters: {
          url_key: { eq: args.categoryUrlKey },
        },
      },
      context,
      selectionSet: `{
        id
        uid
        name
        url_path
        level
        breadcrumbs {
          category_id
          category_name
          category_url_path
          category_level
        }
      }`,
    });

    const category = result?.[0];

    return buildBreadcrumbTrail(category);
  } catch (error) {
    context.logger.error(`Fetch breadcrumbs error: ${error.message?.substring(0, 58)}`);
    return [];
  }
};

module.exports = {
  resolvers: {
    Query: {
      Citisignal_categoryBreadcrumbs: {
        resolve: async (_root, args, context, _info) => {
          try {
            const breadcrumbs = await executeCategoryBreadcrumbs(context, args);

            return {
              items: breadcrumbs || [],
            };
          } catch (error) {
            context.logger.error(`Breadcrumbs error: ${error.message?.substring(0, 63)}`);
            return { items: [] };
          }
        },
      },
    },
  },
};
