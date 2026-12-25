import { RiDeleteBin3Line } from "react-icons/ri";
import { useDispatch, useSelector } from "react-redux";
import {
  removeFromCart,
  updateCartItemQuantity,
} from "../../redux/slices/cartSlice";
import { Link } from "react-router-dom";
import { toast } from "sonner";

const CartContents = ({ cart, userId, guestId }) => {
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
      await dispatch(
        removeFromCart({ productId, guestId, userId, size, color }),
      ).unwrap();
    } catch (error) {
      toast.error(error?.message || "Failed to remove product from cart.", {
        duration: 2500,
      });
    }
  };

  return (
    <div>
      {cart.products.map((product, index) => (
        <div
          key={index}
          className="flex items-start justify-between py-4 border-b"
        >
          <div className="flex items-start">
            <Link to={`/product/${product.productId}`}>
              <img
                src={product.image}
                alt={product.name}
                className="w-20 h-24 object-cover mr-4 rounded cursor-pointer"
              />
            </Link>
            <div>
              <Link
                to={`/product/${product.productId}`}
                className="hover:underline"
              >
                <h3>{product.name}</h3>
              </Link>
              <p className="text-sm text-gray-500">
                Size: {product.size} | Color: {product.color}
              </p>
              <div className="flex items-center mt-2">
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
                  disabled={isCartBusy}
                  className="border rounded px-2 py-1 text-xl font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  -
                </button>
                <span className="mx-4">{product.quantity}</span>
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
                  className="border rounded px-2 py-1 text-xl font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <div>
            <p>Rs. {(product.price * product.quantity).toLocaleString()}</p>
            <button
              onClick={() =>
                handleRemoveFromCart(
                  product.productId,
                  product.size,
                  product.color,
                )
              }
              disabled={isCartBusy}
              className="cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RiDeleteBin3Line className="h-6 w-6 mt-2 text-red-600" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CartContents;
