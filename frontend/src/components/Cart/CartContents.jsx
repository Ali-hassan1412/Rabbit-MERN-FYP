import { RiDeleteBin3Line } from "react-icons/ri";
import { useDispatch, useSelector } from "react-redux";
import {
  removeFromCart,
  updateCartItemQuantity,
} from "../../redux/slices/cartSlice";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../../utils/productImage";

const CartContents = ({ cart, userId, guestId, closeCartDrawer }) => {
  const dispatch = useDispatch();

  const { loading, recovering, activeReconcileRequestId } = useSelector(
    (state) => state.cart,
  );

  const isCartBusy = loading || recovering || !!activeReconcileRequestId;

  // Handle adding or subtracting to cart
  const handleAddToCart = async (productId, delta, quantity, size, color) => {
    if (isCartBusy) return;

    const newQuantity = quantity + delta;

    if (newQuantity < 1) return;

    try {
      await dispatch(
        updateCartItemQuantity({
          productId,
          quantity: newQuantity,
          guestId,
          userId,
          size,
          color,
        }),
      ).unwrap();
    } catch (error) {
      toast.error(error?.message || "Failed to update cart quantity.", {
        duration: 2500,
      });
    }
  };

  const handleRemoveFromCart = async (productId, size, color) => {
    if (isCartBusy) return;

    try {
      const updatedCart = await dispatch(
        removeFromCart({ productId, guestId, userId, size, color }),
      ).unwrap();

      if (updatedCart?.products?.length === 0) {
        closeCartDrawer?.();
      }
    } catch (error) {
      toast.error(error?.message || "Failed to remove product from cart.", {
        duration: 2500,
      });
    }
  };

  return (
    <div>
      {cart.products.map((product) => (
        <div
          key={`${product.productId}-${product.size}-${product.color}`}
          className="flex items-start justify-between gap-2 sm:gap-3 py-4 border-b border-gray-200"
        >
          <div className="flex flex-1 min-w-0 items-start gap-2 sm:gap-3">
            <Link
              to={`/product/${product.productId}`}
              className="shrink-0"
              onClick={closeCartDrawer}
            >
              <img
                src={product.image || PRODUCT_PLACEHOLDER}
                alt={product.name}
                className="w-14 h-20 sm:w-20 sm:h-24 object-cover rounded cursor-pointer"
                onError={handleProductImageError}
              />
            </Link>
            <div className="min-w-0">
              <Link
                to={`/product/${product.productId}`}
                className="hover:underline"
                onClick={closeCartDrawer}
              >
                <h3 className="text-sm sm:text-base font-medium wrap-break-words">
                  {product.name}
                </h3>
              </Link>
              <p className="text-xs sm:text-sm text-gray-500 mt-1 wrap-break-words">
                Size: {product.size} | Color: {product.color}
              </p>
              <div className="flex items-center space-x-4 mt-2">
                <button
                  onClick={() =>
                    handleAddToCart(
                      product.productId,
                      -1,
                      product.quantity,
                      product.size,
                      product.color,
                    )
                  }
                  disabled={isCartBusy || product.quantity <= 1}
                  className="px-3 py-1 bg-gray-200 rounded text-lg cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  -
                </button>
                <span className="min-w-5 text-center text-sm font-medium">
                  {product.quantity}
                </span>
                <button
                  onClick={() =>
                    handleAddToCart(
                      product.productId,
                      1,
                      product.quantity,
                      product.size,
                      product.color,
                    )
                  }
                  disabled={isCartBusy}
                  className="px-3 py-1 bg-gray-200 rounded text-lg cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs sm:text-sm font-semibold whitespace-nowrap">
              Rs. {(product.price * product.quantity).toFixed(2)}
            </p>
            <button
              onClick={() =>
                handleRemoveFromCart(
                  product.productId,
                  product.size,
                  product.color,
                )
              }
              disabled={isCartBusy}
              aria-label={`Remove ${product.name} from cart`}
              className="inline-flex items-center justify-center w-9 h-9 mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RiDeleteBin3Line className="h-5 w-5 text-red-600" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CartContents;
