const transformCartToSemantic = (adobeCart) => {
  if (!adobeCart) return null;

  const items = (adobeCart.items || []).map(transformCartItemToSemantic).filter(Boolean);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const totalValue = items.reduce((total, item) => total + item.totalValue, 0);

  return {
    id: adobeCart.id,
    itemCount,
    totalValue,
    totalDisplay: formatPrice(totalValue),
    items,
    isEmpty: itemCount === 0,
  };
};

const transformCartItemToSemantic = (adobeItem) => {
  if (!adobeItem || !adobeItem.product) return null;

  const product = adobeItem.product;
  const quantity = adobeItem.quantity || 1;

  const priceValue = extractCartItemPrice(adobeItem);
  const totalValue = priceValue * quantity;

  const variantDisplay = extractVariantDisplay(adobeItem);

  const image = extractCartImage(product);

  return {
    id: adobeItem.id,
    productId: product.id,
    sku: product.sku,
    name: product.name,
    quantity,

    priceValue,
    priceDisplay: formatPrice(priceValue),
    totalValue,
    totalDisplay: formatPrice(totalValue),

    image,

    selectedOptions: extractSelectedOptions(adobeItem),
    variantDisplay,
  };
};

const extractCartImage = (product) => {
  const thumbnail = (product.media_gallery || []).find(
    (img) => img.role === 'thumbnail' && img.url
  );

  if (thumbnail) {
    return {
      url: thumbnail.url,
      altText: product.name || 'Product image',
    };
  }

  const mainImage = (product.media_gallery || []).find(
    (img) => (img.role === 'image' || img.role === 'base' || !img.role) && img.url
  );

  if (mainImage) {
    return {
      url: mainImage.url,
      altText: product.name || 'Product image',
    };
  }

  if (product.thumbnail && product.thumbnail.url) {
    return {
      url: product.thumbnail.url,
      altText: product.name || 'Product image',
    };
  }

  if (product.images && product.images.length > 0) {
    return {
      url: product.images[0].url,
      altText: product.name || 'Product image',
    };
  }

  return null;
};

const extractCartItemPrice = (cartItem) => {
  const price =
    cartItem.prices?.price?.value ||
    cartItem.product?.price_range?.minimum_price?.final_price?.value ||
    cartItem.prices?.row_total?.value ||
    0;

  return parseFloat(price) || 0;
};

const extractVariantDisplay = (cartItem) => {
  if (!cartItem.configurable_options) return null;

  return (
    cartItem.configurable_options
      .map((option) => option.value_label)
      .filter(Boolean)
      .join(', ') || null
  );
};

const extractSelectedOptions = (cartItem) => {
  if (!cartItem.configurable_options) return [];

  return cartItem.configurable_options.map((option) => ({
    label: option.option_label,
    value: option.value_label,
    attributeCode: option.attribute_code || '',
  }));
};

const buildAdobeCartInput = (semanticInput, cartId) => {
  const { sku, quantity, selectedOptions } = semanticInput;

  const isConfigurable = selectedOptions && selectedOptions.length > 0;

  if (isConfigurable) {
    return {
      cart_id: cartId,
      cart_items: [
        {
          data: {
            sku,
            quantity,
          },
          selected_options: selectedOptions.map((option) => ({
            option_value: option.value,
            option_id: option.attributeCode,
          })),
        },
      ],
    };
  } else {
    return {
      cart_id: cartId,
      cart_items: [
        {
          data: {
            sku,
            quantity,
          },
        },
      ],
    };
  }
};

const findExistingCartItem = (adobeCart, newItem) => {
  if (!adobeCart || !adobeCart.items || !newItem) return null;

  return adobeCart.items.find((cartItem) => {
    if (cartItem.product.sku !== newItem.sku) return false;

    const cartOptions = cartItem.configurable_options || [];
    const newOptions = newItem.selectedOptions || [];

    if (cartOptions.length !== newOptions.length) return false;

    if (newOptions.length === 0) {
      return true;
    }

    return newOptions.every((newOpt) =>
      cartOptions.some(
        (cartOpt) =>
          cartOpt.attribute_code === newOpt.attributeCode && cartOpt.value_label === newOpt.value
      )
    );
  });
};

const buildCartUpdateInput = (updateInput, cartId) => {
  return {
    cart_id: cartId,
    cart_items: [
      {
        cart_item_id: parseInt(updateInput.cartItemId),
        quantity: updateInput.quantity,
      },
    ],
  };
};

const buildRemoveItemInput = (cartItemId, cartId) => {
  return {
    cart_id: cartId,
    cart_item_id: parseInt(cartItemId),
  };
};

module.exports = {
  transformCartToSemantic,
  transformCartItemToSemantic,
  extractCartImage,
  extractCartItemPrice,
  extractVariantDisplay,
  extractSelectedOptions,
  buildAdobeCartInput,
  findExistingCartItem,
  buildCartUpdateInput,
  buildRemoveItemInput,
};
