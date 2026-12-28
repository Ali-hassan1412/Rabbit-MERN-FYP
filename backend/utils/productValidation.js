// Check whether a product uses variant-based inventory
const isVariantInventory = (product) => {
  return product?.inventoryMode === "variant";
};

// Find a specific size and color combination
const getProductVariant = (product, size, color) => {
  if (!product || !Array.isArray(product.variants)) {
    return null;
  }

  return (
    product.variants.find(
      (variant) => variant.size === size && variant.color === color,
    ) || null
  );
};

// Validate selected product size and color
const isValidProductVariant = (product, size, color) => {
  const validOptions =
    !!product &&
    typeof size === "string" &&
    typeof color === "string" &&
    size.trim().length > 0 &&
    color.trim().length > 0 &&
    Array.isArray(product.sizes) &&
    Array.isArray(product.colors) &&
    product.sizes.includes(size) &&
    product.colors.includes(color);

  if (!validOptions) {
    return false;
  }

  if (isVariantInventory(product)) {
    return !!getProductVariant(product, size, color);
  }

  return true;
};

// Get available stock for a selected variant
const getAvailableStock = (product, size, color) => {
  if (!isValidProductVariant(product, size, color)) {
    return 0;
  }

  const stock = isVariantInventory(product)
    ? getProductVariant(product, size, color)?.stock
    : product.countInStock;

  return Number.isSafeInteger(stock) && stock >= 0 ? stock : 0;
};

// Generate an inventory key for quantity aggregation
const getInventoryKey = (product, size, color) => {
  const productId = product._id.toString();

  if (isVariantInventory(product)) {
    return JSON.stringify([productId, size, color]);
  }

  return JSON.stringify([productId]);
};

// Check whether the requested quantity is available
const hasEnoughStock = (product, size, color, quantity) => {
  return (
    Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    quantity <= getAvailableStock(product, size, color)
  );
};

module.exports = {
  isVariantInventory,
  getProductVariant,
  isValidProductVariant,
  getAvailableStock,
  getInventoryKey,
  hasEnoughStock,
};
