import { useEffect, useState } from "react";
import { toast } from "sonner";
import ProductGrid from "./ProductGrid";
import { useNavigate, useParams } from "react-router-dom";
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

const ProductDetails = ({ productId }) => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { selectedProduct, loading, error, similarProducts } = useSelector(
    (state) => state.products,
  );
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

  const [mainImage, setMainImage] = useState(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [isButtonDisabled, setIsButtonDisabled] = useState(false);

  const productFetchId = productId || id;

  // Calculate total product quantity already in the cart
  const quantityInCart = (cart?.products || []).reduce(
    (total, item) =>
      item.productId === productFetchId ? total + item.quantity : total,
    0,
  );

  // Calculate remaining available stock
  const availableStock = Math.max(
    0,
    (selectedProduct?.countInStock ?? 0) - quantityInCart,
  );

  const isOutOfStock = selectedProduct?.countInStock === 0;

  const isSizeValid = selectedProduct?.sizes?.includes(selectedSize) || false;

  const isColorValid =
    selectedProduct?.colors?.includes(selectedColor) || false;

  const areOptionsDisabled = isOutOfStock || isButtonDisabled || isCartBusy;

  const isAddToCartDisabled =
    areOptionsDisabled ||
    availableStock === 0 ||
    quantity < 1 ||
    quantity > availableStock;

  useEffect(() => {
    if (productFetchId) {
      dispatch(fetchProductDetails(productFetchId));
      dispatch(fetchSimilarProducts({ id: productFetchId }));
    }
  }, [dispatch, productFetchId]);
  // Reset selections when switching products
  useEffect(() => {
    setSelectedSize("");
    setSelectedColor("");
    setQuantity(1);
    setMainImage(null);
  }, [productFetchId]);

  // Keep quantity within available stock
  useEffect(() => {
    setQuantity((prev) =>
      availableStock === 0 ? 0 : Math.min(Math.max(prev, 1), availableStock),
    );
  }, [availableStock, productFetchId]);

  // Clear selections that are no longer available
  useEffect(() => {
    setSelectedSize((prev) =>
      selectedProduct?.sizes?.includes(prev) ? prev : "",
    );

    setSelectedColor((prev) =>
      selectedProduct?.colors?.includes(prev) ? prev : "",
    );
  }, [selectedProduct]);

  useEffect(() => {
    if (selectedProduct?.images?.length > 0) {
      setMainImage(selectedProduct.images[0].url);
    }
  }, [selectedProduct]);

  // function for inc and dec in Quantity
  const handleQuantityChange = (action) => {
    if (areOptionsDisabled || availableStock === 0) return;

    if (action === "plus" && quantity < availableStock) {
      setQuantity((prev) => Math.min(prev + 1, availableStock));
    }

    if (action === "minus" && quantity > 1) {
      setQuantity((prev) => Math.max(prev - 1, 1));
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
        quantity,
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
    <div className="p-6">
      {selectedProduct && (
        <div className="max-w-6xl mx-auto bg-white p-8 rounded-lg">
          <div className="flex flex-col md:flex-row">
            {/* Left Thumbnails */}
            <div className="hidden md:flex flex-col space-y-4 mr-6">
              {selectedProduct.images.map((image, index) => (
                <img
                  key={index}
                  src={image.url}
                  alt={image.altText || `Thumbnail ${index}`}
                  className={`w-20 h-20 object-cover rounded-lg cursor-pointer border ${
                    mainImage === image.url ? "border-black" : "border-gray-300"
                  }`}
                  onClick={() => setMainImage(image.url)}
                  onError={(e) => {
                    e.currentTarget.src =
                      "https://placehold.co/500x500?text=Product+Image";
                  }}
                />
              ))}
            </div>

            {/* Main Image */}
            <div className="md:w-1/2">
              <div className="mb-4">
                <img
                  src={mainImage}
                  alt="Main Product"
                  className="w-full h-auto object-cover rounded-lg"
                  onError={(e) => {
                    e.currentTarget.src =
                      "https://placehold.co/500x500?text=Product+Image";
                  }}
                />
              </div>
            </div>

            {/* Mobile Thumbnail */}
            <div className="md:hidden flex space-x-4 mb-4">
              {selectedProduct.images.map((image, index) => (
                <img
                  key={index}
                  src={image.url}
                  alt={image.altText || `Thumbnail ${index}`}
                  className={`w-20 h-20 object-cover rounded-lg cursor-pointer border ${
                    mainImage === image.url ? "border-black" : "border-gray-300"
                  }`}
                  onClick={() => setMainImage(image.url)}
                  onError={(e) => {
                    e.currentTarget.src =
                      "https://placehold.co/500x500?text=Product+Image";
                  }}
                />
              ))}
            </div>

            {/* Right Side */}
            <div className="md:w-1/2 md:ml-10">
              <h1 className="text-2xl md:text-3xl font-semibold mb-2">
                {selectedProduct.name}
              </h1>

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
              <p className="text-gray-600 mb-4">
                {selectedProduct.description}
              </p>

              {/* Colors */}
              <div className="mb-4">
                <p className="text-gray-700 ">Colors:</p>
                <div className="flex gap-2 mt-2">
                  {selectedProduct.colors.map((color) => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      disabled={areOptionsDisabled}
                      aria-label={color}
                      aria-pressed={selectedColor === color}
                      className={`w-8 h-8 rounded-full border border-gray-300 cursor-pointer transition enabled:hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed ${
                        selectedColor === color ? "ring-2 ring-blue-500" : ""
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
                <div className="flex gap-2 mt-2">
                  {selectedProduct.sizes.map((size) => (
                    <button
                      key={size}
                      onClick={() => setSelectedSize(size)}
                      disabled={areOptionsDisabled}
                      aria-pressed={selectedSize === size}
                      className={`px-4 py-2 rounded border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        selectedSize === size ? "bg-black text-white" : ""
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity */}
              <div className="mb-6">
                <p className="text-gray-700">Quantity:</p>
                <div className="flex items-center space-x-4 mt-2">
                  <button
                    onClick={() => handleQuantityChange("minus")}
                    disabled={
                      areOptionsDisabled ||
                      availableStock === 0 ||
                      quantity <= 1
                    }
                    className="px-2 py-1 bg-gray-200 rounded text-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    -
                  </button>
                  <span className="text-lg">
                    {availableStock === 0 ? 0 : quantity}
                  </span>
                  <button
                    onClick={() => handleQuantityChange("plus")}
                    disabled={
                      areOptionsDisabled ||
                      availableStock === 0 ||
                      quantity >= availableStock
                    }
                    className="px-2 py-1 bg-gray-200 rounded text-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Add to Cart */}
              <button
                onClick={handleAddToCart}
                disabled={isAddToCartDisabled}
                className="bg-black text-white py-2 px-6 rounded w-full mb-4 cursor-pointer enabled:hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isButtonDisabled
                  ? "Adding..."
                  : isOutOfStock
                    ? "OUT OF STOCK"
                    : availableStock === 0
                      ? "ALL AVAILABLE STOCK IN CART"
                      : "ADD TO CART"}
              </button>

              {/* Go to Checkout */}
              {cart?.products?.length > 0 && (
                <button
                  onClick={handleCheckout}
                  disabled={isCartBusy || isButtonDisabled}
                  className="block w-full text-center border border-black text-black py-2 px-6 rounded mb-4 enabled:hover:ring-black enabled:hover:ring transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
          <div className="mt-20">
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
