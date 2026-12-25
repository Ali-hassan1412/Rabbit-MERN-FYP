// Validate selected product size and color
const isValidProductVariant = (product, size, color) => {
  return (
    !!product &&
    typeof size === "string" &&
    typeof color === "string" &&
    size.trim().length > 0 &&
    color.trim().length > 0 &&
    Array.isArray(product.sizes) &&
    Array.isArray(product.colors) &&
    product.sizes.includes(size) &&
    product.colors.includes(color)
  );
};

module.exports = { isValidProductVariant };
