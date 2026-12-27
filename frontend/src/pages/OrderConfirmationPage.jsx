import { useEffect } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../utils/productImage";

const OrderConfirmationPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { order } = useSelector((state) => state.checkout);
  const { user } = useSelector((state) => state.auth);

  const isValidOrder =
    !!order?._id &&
    order._id === location.state?.orderId &&
    order.user === user?._id;

  // Redirect if no valid confirmed order exists
  useEffect(() => {
    if (!isValidOrder) {
      navigate("/profile", { replace: true });
    }
  }, [isValidOrder, navigate]);

  const calculateEstimatedDelivery = (createdAt) => {
    const orderDate = new Date(createdAt);
    orderDate.setDate(orderDate.getDate() + 10);
    return orderDate.toLocaleDateString();
  };

  if (!isValidOrder) return null;

  const totalItems = order.orderItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 tracking-normal">
      {/* Success Header */}
      <div className="text-center mb-8">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-100 flex items-center justify-center">
          <svg
            className="w-9 h-9 text-emerald-700"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m5 12 4 4L19 6"
            />
          </svg>
        </div>

        <h1 className="text-2xl sm:text-4xl font-bold text-emerald-600 mb-3">
          Thank you for your order!
        </h1>

        <p className="text-gray-600 mb-3">
          Your order has been placed successfully.
        </p>

        <Link
          to="/profile"
          className="text-lg font-medium text-gray-600 underline hover:text-black transition-colors"
        >
          My Orders &rarr;
        </Link>
      </div>

      {/* Order Card */}
      <div className="p-4 sm:p-6 rounded-lg border border-gray-200 bg-white">
        {/* Order Information */}
        <div className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-5 border-b border-gray-200">
          <div className="min-w-0">
            <p className="text-sm text-gray-500 mb-1">Order ID</p>

            <h2 className="text-sm sm:text-base font-semibold wrap-break-words">
              {order._id}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              Order Date: {new Date(order.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-sm text-gray-500 mb-1">Estimated Delivery</p>

            <p className="text-black font-medium">
              {calculateEstimatedDelivery(order.createdAt)}
            </p>
          </div>
        </div>

        {/* Order Summary */}
        <div className="mt-6">
          <h3 className="text-lg font-semibold mb-3">Order Summary</h3>

          {order.orderItems.map((item) => (
            <div
              key={`${item.productId}-${item.size}-${item.color}`}
              className="flex items-center justify-between gap-3 py-4 border-b border-gray-200"
            >
              <div className="flex flex-1 items-center gap-3 sm:gap-4 min-w-0">
                <Link
                  to={`/product/${item.productId}`}
                  className="relative shrink-0"
                >
                  <img
                    src={item.image || PRODUCT_PLACEHOLDER}
                    alt={item.name}
                    className="w-16 h-20 sm:w-20 sm:h-24 object-cover rounded-md border border-gray-200"
                    onError={handleProductImageError}
                  />

                  <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 flex items-center justify-center bg-gray-600 text-white text-sm font-medium rounded-full">
                    {item.quantity}
                  </span>
                </Link>

                <div className="min-w-0">
                  <Link
                    to={`/product/${item.productId}`}
                    className="hover:underline"
                  >
                    <h4 className="text-base sm:text-lg font-semibold leading-snug wrap-break-words">
                      {item.name}
                    </h4>
                  </Link>

                  <p className="text-sm text-gray-600 mt-1">
                    {item.size} / {item.color}
                  </p>

                  <p className="text-sm text-gray-600 mt-1">
                    Rs. {item.price.toFixed(2)} / unit
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-base font-semibold">
                  Rs. {(item.price * item.quantity).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Order Totals */}
        <div className="py-6 space-y-3">
          <div className="flex justify-between items-center">
            <p>
              Subtotal{" "}
              <span className="text-sm text-gray-500">
                ({totalItems} {totalItems === 1 ? "item" : "items"})
              </span>
            </p>

            <p>Rs. {order.totalPrice.toFixed(2)}</p>
          </div>

          <div className="flex justify-between items-center">
            <p>Shipping</p>
            <p>Free</p>
          </div>

          <div className="flex justify-between items-center text-lg font-semibold border-t border-gray-200 pt-4">
            <p>Total</p>
            <p>Rs. {order.totalPrice.toFixed(2)}</p>
          </div>
        </div>

        {/* Payment and Delivery Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-gray-200">
          {/* Payment */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-lg font-semibold mb-3">Payment</h4>

            <p className="text-gray-700">
              {order.paymentMethod === "COD"
                ? "Cash on Delivery (COD)"
                : order.paymentMethod}
            </p>

            <span
              className={`inline-block mt-3 px-3 py-1 rounded-full text-xs font-medium ${
                order.status === "Cancelled"
                  ? "bg-red-100 text-red-700"
                  : order.isPaid
                    ? "bg-green-100 text-green-700"
                    : "bg-yellow-100 text-yellow-700"
              }`}
            >
              {order.status === "Cancelled"
                ? "Cancelled"
                : order.isPaid
                  ? "Paid"
                  : "Payment Pending"}
            </span>
          </div>

          {/* Delivery */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-lg font-semibold mb-3">Delivery</h4>

            <div className="text-sm text-gray-600 space-y-1 wrap-break-words">
              <p className="font-medium text-gray-800">
                {order.shippingAddress.firstName}{" "}
                {order.shippingAddress.lastName}
              </p>

              <p>{order.shippingAddress.address}</p>

              <p>
                {order.shippingAddress.city}, {order.shippingAddress.postalCode}
              </p>

              <p>{order.shippingAddress.country}</p>

              <p>{order.shippingAddress.phone}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Continue Shopping */}
      <div className="mt-8 text-center">
        <Link
          to="/collections/all"
          className="inline-block bg-black text-white px-8 py-3 rounded-md hover:bg-gray-800 transition-colors font-medium"
        >
          Continue Shopping &rarr;
        </Link>
      </div>
    </div>
  );
};

export default OrderConfirmationPage;
