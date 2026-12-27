export const PRODUCT_PLACEHOLDER = "/product-placeholder.svg";

export const getProductImage = (product) => {
  return product?.images?.[0]?.url || PRODUCT_PLACEHOLDER;
};

export const handleProductImageError = (event) => {
  const image = event.currentTarget;

  if (image.getAttribute("src") !== PRODUCT_PLACEHOLDER) {
    image.src = PRODUCT_PLACEHOLDER;
  }
};
