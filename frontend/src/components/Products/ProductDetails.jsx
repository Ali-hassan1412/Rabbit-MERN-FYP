import { useEffect, useState } from "react";
import { toast } from "sonner";
import ProductGrid from "./ProductGrid";
import { Link, useNavigate, useParams } from "react-router-dom";
import { HiOutlinePencilSquare } from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchProductDetails,
  fetchSimilarProducts,
} from "../../redux/slices/productsSlice";
import { addToCart, reconcileCart } from "../../redux/slices/cartSlice";
import { colornames } from "color-name-list";
import {
  hasValidDiscount,
  getEffectivePrice,
  getDiscountPercentage,
} from "../../utils/productPricing";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../../utils/productImage";

const ProductDetails = ({ productId }) => {
  const { id } = useParams();
  const productFetchId = productId || id;

  return (
    <ProductDetailsContent
      key={productFetchId}
      productFetchId={productFetchId}
    />
  );
};

const ProductDetailsContent = ({ productFetchId }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    selectedProduct: fetchedProduct,
    loading,
    error,
    similarProducts,
  } = useSelector((state) => state.products);

  const selectedProduct =
    fetchedProduct?._id === productFetchId ? fetchedProduct : null;
  const { user, guestId } = useSelector((state) => state.auth);
  const {
    cart,
    loading: cartLoading,
    recovering,
    activeReconcileRequestId,
  } = useSelector((state) => state.cart);

  const isCartBusy = cartLoading || recovering || !!activeReconcileRequestId;

  const handleCheckout = async () => {
    if (isCartBusy || isButtonDisabled) return;

    try {
      const result = await dispatch(reconcileCart({ guestId })).unwrap();

      // Allow the customer to review any cart adjustments
      if (result.adjustments.length > 0) return;

      // Prevent checkout if the cart is empty
      if (!result.cart?.products?.length) return;

      if (!user) {
        navigate("/login?redirect=checkout");
      } else {
        navigate("/checkout");
      }
    } catch (error) {
      if (error?.name === "ConditionError") return;

      toast.error(
        error?.message || "Unable to validate your cart. Please try again.",
        { duration: 2500 },
      );
    }
  };

  const [chosenImage, setMainImage] = useState(null);

  const mainImage = selectedProduct?.images?.some(
    (image) => image.url === chosenImage,
  )
    ? chosenImage
    : selectedProduct?.images?.[0]?.url || PRODUCT_PLACEHOLDER;
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [isButtonDisabled, setIsButtonDisabled] = useState(false);

  const isVariantInventory = selectedProduct?.inventoryMode === "variant";
  const variants = Array.isArray(selectedProduct?.variants)
    ? selectedProduct.variants
    : [];
  const stockNumber = (value) =>
    Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const physicalStock = (size, color) =>
    isVariantInventory
      ? stockNumber(
          variants.find((v) => v.size === size && v.color === color)?.stock,
        )
      : stockNumber(selectedProduct?.countInStock);
  const remainingStock = (size, color) => {
    const stock = physicalStock(size, color);
    const inCart = (cart?.products || []).reduce((total, item) => {
      const itemId = item.productId?._id ?? item.productId;
      if (String(itemId) !== String(productFetchId)) return total;
      if (isVariantInventory && (item.size !== size || item.color !== color))
        return total;
      return total + stockNumber(item.quantity);
    }, 0);
    return Math.max(0, stock - inCart);
  };

  const isSizeValid = selectedProduct?.sizes?.includes(selectedSize) || false;
  const isColorValid =
    selectedProduct?.colors?.includes(selectedColor) || false;
  const hasSelection = isSizeValid && isColorValid;
  const availableStock =
    isVariantInventory && !hasSelection
      ? 0
      : remainingStock(selectedSize, selectedColor);
  const isOutOfStock = isVariantInventory
    ? !variants.some((v) => stockNumber(v.stock) > 0)
    : stockNumber(selectedProduct?.countInStock) === 0;
  const isSelectedOutOfStock =
    hasSelection && physicalStock(selectedSize, selectedColor) === 0;
  const areOptionsDisabled = isButtonDisabled || isCartBusy;
  const isAddToCartDisabled =
    areOptionsDisabled || isOutOfStock || !hasSelection || availableStock === 0;
  const validQuantity =
    !hasSelection || availableStock === 0
      ? 0
      : Math.min(Math.max(quantity, 1), availableStock);

  const handleSelectSize = (size) => {
    setSelectedSize(size);
    setQuantity(1);
  };
  const handleSelectColor = (color) => {
    setSelectedColor(color);
    setQuantity(1);
  };

  useEffect(() => {
    if (productFetchId) {
      dispatch(fetchProductDetails(productFetchId));
      dispatch(fetchSimilarProducts({ id: productFetchId }));
    }
  }, [dispatch, productFetchId]);

  // function for inc and dec in Quantity
  const handleQuantityChange = (action) => {
    if (areOptionsDisabled || !hasSelection || availableStock === 0) return;

    if (action === "plus" && validQuantity < availableStock) {
      setQuantity(Math.min(validQuantity + 1, availableStock));
    }

    if (action === "minus" && validQuantity > 1) {
      setQuantity(Math.max(validQuantity - 1, 1));
    }
  };

  const handleAddToCart = () => {
    if (isAddToCartDisabled) return;

    if (!isSizeValid) {
      toast.error("Please select a size.", {
        duration: 2000,
      });
      return;
    }

    if (!isColorValid) {
      toast.error("Please select a color.", {
        duration: 2000,
      });
      return;
    }

    setIsButtonDisabled(true);

    dispatch(
      addToCart({
        productId: productFetchId,
        quantity: validQuantity,
        size: selectedSize,
        color: selectedColor,
        guestId,
        userId: user?._id,
      }),
    )
      .unwrap()
      .then(() => {
        setQuantity(1);

        toast.success("Product added to cart!", {
          duration: 1000,
        });
      })
      .catch((error) => {
        toast.error(
          typeof error === "string"
            ? error
            : error?.message || "Failed to add product to cart.",
          { duration: 2000 },
        );
      })
      .finally(() => {
        setIsButtonDisabled(false);
      });
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 px-4 text-center">
        <h2 className="text-3xl font-bold mb-3">Product Unavailable</h2>

        <p className="text-gray-500 mb-6">
          This product may no longer be available, or something went wrong.
        </p>

        <button
          onClick={() => navigate("/collections/all")}
          className="bg-black text-white px-6 py-3 rounded-md hover:bg-gray-800 transition-colors cursor-pointer"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-4 lg:p-6">
      {selectedProduct && (
        <div className="max-w-6xl mx-auto bg-white p-3 sm:p-5 lg:p-8 rounded-lg">
          <div className="flex flex-col lg:flex-row lg:gap-6 xl:gap-10">
            {/* Left Thumbnails */}
            <div className="hidden lg:flex flex-col gap-3 shrink-0">
              {selectedProduct.images.map((image, index) => (
                <img
                  key={index}
                  src={image.url}
                  alt={image.altText || `Thumbnail ${index}`}
                  className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 object-cover rounded-lg cursor-pointer border ${
                    mainImage === image.url ? "border-black" : "border-gray-300"
                  }`}
                  onClick={() => setMainImage(image.url)}
                  onError={handleProductImageError}
                />
              ))}
            </div>

            {/* Main Image */}
            <div className="w-full lg:flex-1 lg:min-w-0">
              <div className="mb-4">
                <img
                  src={mainImage}
                  alt="Main Product"
                  className="w-full h-auto object-cover rounded-lg"
                  onError={handleProductImageError}
                />
              </div>
            </div>

            {/* Mobile Thumbnail */}
            <div className="lg:hidden flex gap-3 mb-5 overflow-x-auto pb-2">
              {selectedProduct.images.map((image, index) => (
                <img
                  key={index}
                  src={image.url}
                  alt={image.altText || `Thumbnail ${index}`}
                  className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 object-cover rounded-lg cursor-pointer border ${
                    mainImage === image.url ? "border-black" : "border-gray-300"
                  }`}
                  onClick={() => setMainImage(image.url)}
                  onError={handleProductImageError}
                />
              ))}
            </div>

            {/* Right Side */}
            <div className="w-full min-w-0 lg:flex-1">
              <div className="flex items-start justify-between gap-3 mb-3">
                <h1 className="flex-1 min-w-0 text-xl sm:text-2xl lg:text-3xl font-semibold wrap-break-words">
                  {selectedProduct.name}
                </h1>

                {user?.role === "admin" && (
                  <Link
                    to={`/admin/products/${selectedProduct._id}/edit`}
                    className="inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap border border-black text-black bg-white px-3 py-2 rounded text-xs sm:text-sm font-medium hover:ring hover:ring-black focus-visible:ring focus-visible:ring-black transition-all duration-300 cursor-pointer"
                  >
                    <HiOutlinePencilSquare className="w-4 h-4" />
                    Edit Product
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="text-2xl font-semibold text-gray-900">
                  Rs. {getEffectivePrice(selectedProduct).toFixed(2)}
                </span>

                {hasValidDiscount(selectedProduct) && (
                  <>
                    <span className="text-lg text-gray-400 line-through">
                      Rs. {selectedProduct.price.toFixed(2)}
                    </span>

                    <span className="text-sm text-green-600 font-medium">
                      {getDiscountPercentage(selectedProduct)}% OFF
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm sm:text-base text-gray-600 mb-4 leading-relaxed wrap-break-words">
                {selectedProduct.description}
              </p>

              {/* Colors */}
              <div className="mb-4">
                <p className="text-gray-700 ">Colors:</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {selectedProduct.colors.map((color) => (
                    <button
                      key={color}
                      onClick={() => handleSelectColor(color)}
                      disabled={areOptionsDisabled}
                      title={color}
                      aria-label={color}
                      aria-pressed={isColorValid && selectedColor === color}
                      className={`w-8 h-8 rounded-full border border-gray-300 cursor-pointer transition enabled:hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed ${
                        isColorValid && selectedColor === color
                          ? "ring-2 ring-blue-500"
                          : ""
                      }`}
                      style={{
                        backgroundColor:
                          colornames.find(
                            (item) =>
                              item.name.toLowerCase() === color.toLowerCase(),
                          )?.hex || color,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div className="mb-4">
                <p className="text-gray-700 ">Size:</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {selectedProduct.sizes.map((size) => (
                    <button
                      key={size}
                      onClick={() => handleSelectSize(size)}
                      disabled={areOptionsDisabled}
                      title={size}
                      aria-pressed={isSizeValid && selectedSize === size}
                      className={`px-4 py-2 rounded border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isSizeValid && selectedSize === size
                          ? "bg-black text-white"
                          : ""
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <p
                className={`mb-4 text-sm ${isOutOfStock || isSelectedOutOfStock ? "text-red-600" : hasSelection && availableStock > 0 ? "text-green-700" : "text-gray-600"}`}
                aria-live="polite"
              >
                {isOutOfStock || isSelectedOutOfStock
                  ? "Out of stock"
                  : !hasSelection
                    ? "Select a size and color to check availability."
                    : availableStock > 0
                      ? `${availableStock} available to add`
                      : "All available stock is already in your cart."}
              </p>

              {/* Quantity */}
              <div className="mb-6">
                <p className="text-gray-700">Quantity:</p>
                <div className="flex items-center space-x-4 mt-2">
                  <button
                    onClick={() => handleQuantityChange("minus")}
                    disabled={
                      areOptionsDisabled ||
                      !hasSelection ||
                      availableStock === 0 ||
                      validQuantity <= 1
                    }
                    className="w-11 h-11 flex items-center justify-center bg-gray-200 rounded text-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    -
                  </button>
                  <span className="text-lg">{validQuantity}</span>
                  <button
                    onClick={() => handleQuantityChange("plus")}
                    disabled={
                      areOptionsDisabled ||
                      !hasSelection ||
                      availableStock === 0 ||
                      validQuantity >= availableStock
                    }
                    className="w-11 h-11 flex items-center justify-center bg-gray-200 rounded text-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Add to Cart */}
              <button
                onClick={handleAddToCart}
                disabled={isAddToCartDisabled}
                className="bg-black text-white py-3 px-4 rounded w-full mb-4 text-sm sm:text-base font-medium cursor-pointer enabled:hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isButtonDisabled ? "Adding..." : "ADD TO CART"}
              </button>

              {/* Go to Checkout */}
              {cart?.products?.length > 0 && (
                <button
                  onClick={handleCheckout}
                  disabled={isCartBusy || isButtonDisabled}
                  className="block w-full text-center border border-black text-black py-3 px-4 rounded mb-4 text-sm sm:text-base font-medium enabled:hover:ring-black enabled:hover:ring transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {activeReconcileRequestId
                    ? "VALIDATING CART..."
                    : "GO TO CHECKOUT"}
                </button>
              )}

              {/* Characteristics */}
              <div className="mt-10 text-gray-700">
                <h3 className="text-xl font-bold mb-4">Characteristics:</h3>
                <table className="w-full text-left text-sm text-gray-600">
                  <tbody>
                    <tr>
                      <td className="py-1">Brand</td>
                      <td className="py-1">{selectedProduct.brand}</td>
                    </tr>
                    <tr>
                      <td className="py-1">Material</td>
                      <td className="py-1">{selectedProduct.material}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Similar Products Section */}
          <div className="mt-10 sm:mt-14 lg:mt-20">
            <h2 className="text-2xl text-center font-medium mb-4">
              You May Also Like
            </h2>
            <ProductGrid
              products={similarProducts}
              loading={loading}
              error={error}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductDetails;
