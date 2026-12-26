export const hasValidDiscount = (product) => {
  return (
    Number.isFinite(product.discountPrice) &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
  );
};

export const getEffectivePrice = (product) => {
  return hasValidDiscount(product) ? product.discountPrice : product.price;
};

export const getDiscountPercentage = (product) => {
  return hasValidDiscount(product)
    ? Math.round(
        ((product.price - product.discountPrice) / product.price) * 100,
      )
    : 0;
};
