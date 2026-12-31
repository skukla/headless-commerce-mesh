const transformCategory = (category) => {
  if (!category) return null;

  const href = category.url_path ? `/${category.url_path}` : '/';

  return {
    id: String(category.id || category.uid),
    name: category.name || '',
    href: href,
    label: category.name || '',

    level: category.level || 0,
    position: category.position || 0,

    includeInMenu: category.include_in_menu === 1 || category.include_in_menu === true,
    isActive: category.is_active === true || category.is_active === 1,
    productCount: category.product_count || 0,

    children: category.children?.map(transformCategory).filter(Boolean) || [],

    urlPath: category.url_path || '',
    urlKey: category.url_key || '',
    parentId: category.parent_id || null,
    description: category.description || null,
    metaTitle: category.meta_title || category.name,
    metaDescription: category.meta_description || null,
  };
};

const filterForNavigation = (categories, maxItems = 10) => {
  if (!categories || !Array.isArray(categories)) return [];

  return categories
    .filter((cat) => cat.includeInMenu && cat.isActive && cat.name && cat.href)
    .sort((a, b) => a.position - b.position)
    .slice(0, maxItems)
    .map((cat) => ({
      ...cat,
      children: filterForNavigation(cat.children, maxItems),
    }));
};

const buildHeaderNav = (categories, maxItems = 5) => {
  if (!categories || !Array.isArray(categories)) return [];

  return categories.slice(0, maxItems).map((cat) => ({
    href: cat.href,
    label: cat.label,
    category: cat.urlKey,
    children:
      cat.children?.slice(0, 5).map((child) => ({
        href: child.href,
        label: child.label,
        category: child.urlKey,
      })) || [],
  }));
};

const buildFooterNav = (categories, maxItems = 8) => {
  if (!categories || !Array.isArray(categories)) return [];

  return categories.slice(0, maxItems).map((cat) => ({
    href: cat.href,
    label: cat.label,
  }));
};

const buildBreadcrumbs = (category, includeHome = false) => {
  const breadcrumbs = [];

  if (includeHome) {
    breadcrumbs.push({
      categoryId: null,
      name: 'Home',
      urlPath: '/',
      level: 0,
    });
  }

  if (category?.breadcrumbs && Array.isArray(category.breadcrumbs)) {
    category.breadcrumbs.forEach((crumb, index) => {
      breadcrumbs.push({
        categoryId: crumb.category_id || null,
        name: crumb.category_name || '',
        urlPath: crumb.category_url_path || '',
        level: includeHome ? index + 1 : index,
      });
    });
  }

  if (category) {
    breadcrumbs.push({
      categoryId: category.id || null,
      name: category.name || '',
      urlPath: category.url_path || '',
      level: breadcrumbs.length,
      isActive: true,
    });
  }

  return breadcrumbs;
};

const findCategoryByUrlKey = (categories, urlKey) => {
  if (!categories || !urlKey) return null;

  for (const category of categories) {
    if (category.urlKey === urlKey || category.url_key === urlKey) {
      return category;
    }

    if (category.children && category.children.length > 0) {
      const found = findCategoryByUrlKey(category.children, urlKey);
      if (found) return found;
    }
  }

  return null;
};

const getCategoryPath = (categories, categoryId, path = []) => {
  if (!categories || !categoryId) return [];

  for (const category of categories) {
    const currentPath = [...path, category];

    if (String(category.id) === String(categoryId)) {
      return currentPath;
    }

    if (category.children && category.children.length > 0) {
      const foundPath = getCategoryPath(category.children, categoryId, currentPath);
      if (foundPath.length > 0) return foundPath;
    }
  }

  return [];
};

const flattenCategories = (categories, maxDepth = Infinity, currentDepth = 0) => {
  if (!categories || currentDepth >= maxDepth) return [];

  const flattened = [];

  categories.forEach((category) => {
    flattened.push({
      ...category,
      depth: currentDepth,
      children: undefined,
    });

    if (category.children && category.children.length > 0) {
      flattened.push(...flattenCategories(category.children, maxDepth, currentDepth + 1));
    }
  });

  return flattened;
};

const buildMegaMenu = (categories) => {
  if (!categories || !Array.isArray(categories)) return { columns: [] };

  const columns = [];
  const itemsPerColumn = 5;

  categories.forEach((category, index) => {
    const columnIndex = Math.floor(index / itemsPerColumn);

    if (!columns[columnIndex]) {
      columns[columnIndex] = [];
    }

    columns[columnIndex].push({
      title: category.name,
      href: category.href,
      items: (category.children || []).slice(0, 8).map((child) => ({
        label: child.name,
        href: child.href,
      })),
    });
  });

  return { columns };
};

module.exports = {
  transformCategory,
  filterForNavigation,
  buildHeaderNav,
  buildFooterNav,
  buildBreadcrumbs,
  findCategoryByUrlKey,
  getCategoryPath,
  flattenCategories,
  buildMegaMenu,
};
