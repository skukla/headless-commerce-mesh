const formatPrice = (amount) => {
  if (!amount && amount !== 0) return '$0.00';
  return `$${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
};

const calculateDiscountPercent = (regularPrice, finalPrice) => {
  if (!regularPrice || !finalPrice || finalPrice >= regularPrice) return null;
  return Math.round(((regularPrice - finalPrice) / regularPrice) * 100);
};

const extractPriceValue = (product, priceType, isComplex) => {
  if (!product) return null;

  if (isComplex) {
    return priceType === 'regular'
      ? product.priceRange?.minimum?.regular?.amount?.value
      : product.priceRange?.minimum?.final?.amount?.value;
  }

  return priceType === 'regular'
    ? product.price?.regular?.amount?.value
    : product.price?.final?.amount?.value;
};

const extractPriceFromAnyFormat = (priceObj) => {
  if (!priceObj) return null;

  if (typeof priceObj === 'number') return priceObj;

  if (priceObj.value !== undefined) return priceObj.value;

  if (priceObj.amount?.value !== undefined) return priceObj.amount.value;

  if (priceObj.regular_price !== undefined) return priceObj.regular_price;
  if (priceObj.final_price !== undefined) return priceObj.final_price;

  return null;
};

const isOnSale = (regularPrice, finalPrice) => {
  return regularPrice && finalPrice && finalPrice < regularPrice;
};

const formatPriceRange = (minPrice, maxPrice) => {
  const formattedMin = formatPrice(minPrice);
  const formattedMax = formatPrice(maxPrice);

  if (minPrice === maxPrice) {
    return formattedMin;
  }

  return `${formattedMin} - ${formattedMax}`;
};

const parsePriceRange = (rangeStr) => {
  if (!rangeStr || typeof rangeStr !== 'string') {
    return { from: 0, to: 999999 };
  }

  const [min, max] = rangeStr.split('-').map((v) => parseFloat(v));
  return {
    from: min || 0,
    to: max || 999999,
  };
};

module.exports = {
  formatPrice,
  calculateDiscountPercent,
  extractPriceValue,
  extractPriceFromAnyFormat,
  isOnSale,
  formatPriceRange,
  parsePriceRange,
};
