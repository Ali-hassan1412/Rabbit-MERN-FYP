const getEffectivePrice = (product) => {
  const { price, discountPrice } = product;

  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Invalid product price.");
  }

  const hasValidDiscount =
    Number.isFinite(discountPrice) &&
    discountPrice > 0 &&
    discountPrice < price;

  return hasValidDiscount ? discountPrice : price;
};

module.exports = { getEffectivePrice };
