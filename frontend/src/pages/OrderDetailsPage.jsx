import { Link, useParams } from "react-router-dom";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchOrderDetails } from "../redux/slices/orderSlice";
import { getOrderStatus } from "../utils/orderStatus";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../utils/productImage";

const OrderDetailsPage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = user?.role === "admin";
  const { orderDetails, loading, error } = useSelector((state) => state.orders);

  useEffect(() => {
    dispatch(fetchOrderDetails(id));
  }, [dispatch, id]);

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Order Details</h2>

        <Link
          to={isAdmin ? "/admin/orders" : "/profile"}
          className="inline-flex items-center justify-center border border-black text-black px-3 py-2 rounded text-xs sm:text-sm font-medium hover:ring hover:ring-black transition-all duration-300"
        >
          &larr; {isAdmin ? "Back to Order Management" : "Back to Profile"}
        </Link>
      </div>
      {!orderDetails || orderDetails._id !== id ? (
        <p>No order details found.</p>
      ) : (
        <div className="p-4 sm:p-6 rounded-lg border border-gray-300">
          {/* Order Info */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 mb-6 sm:mb-8">
            <div>
              <h3 className="text-base sm:text-lg md:text-xl font-semibold wrap-break-words">
                Order ID: #{orderDetails._id}
              </h3>
              <p className="text-gray-600">
                {new Date(orderDetails.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
              <span
                className={`${
                  orderDetails.isPaid
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                } px-3 py-1 rounded-full text-sm font-medium mb-2`}
              >
                {orderDetails.isPaid ? "Paid" : "Unpaid"}
              </span>
              <span
                className={`${getOrderStatus(orderDetails).color} px-3 py-1 rounded-full text-sm font-medium mb-2`}
              >
                {getOrderStatus(orderDetails).label}
              </span>
            </div>
          </div>

          {/* Customer, Payment, Shipping Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 mb-8 text-sm sm:text-base wrap-break-words">
            <div>
              <h4 className="text-lg font-semibold mb-2">Payment Info</h4>
              <p>
                Payment Method:{" "}
                {orderDetails.paymentMethod === "COD"
                  ? "Cash on Delivery (COD)"
                  : orderDetails.paymentMethod}
              </p>
              <p>Status: {orderDetails.isPaid ? "Paid" : "Unpaid"}</p>
            </div>
            <div>
              <h4 className="text-lg font-semibold mb-2">Shipping Info</h4>
              <p>Shipping Method: Standard Delivery</p>
              <p>Shipping Cost: Free</p>
              <p>Address: {orderDetails.shippingAddress?.address}</p>
              <p>
                {[
                  orderDetails.shippingAddress?.city,
                  orderDetails.shippingAddress?.postalCode,
                  orderDetails.shippingAddress?.country,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>

            <div>
              <h4 className="text-lg font-semibold mb-2">Customer Info</h4>
              <p>
                Name: {orderDetails.shippingAddress?.firstName}{" "}
                {orderDetails.shippingAddress?.lastName}
              </p>
              <p>Phone: {orderDetails.shippingAddress?.phone}</p>
              <p>Email: {orderDetails.user?.email || "N/A"}</p>
            </div>
          </div>

          {/* Product List */}
          <h4 className="text-lg font-semibold mb-4">Products</h4>

          <div className="hidden lg:block overflow-x-auto">
            <table className="min-w-full text-sm sm:text-base text-gray-600 mb-4">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className="py-2 px-4">Name</th>
                  <th className="py-2 px-4">Unit Price</th>
                  <th className="py-2 px-4">Quantity</th>
                  <th className="py-2 px-4">Total</th>
                </tr>
              </thead>
              <tbody>
                {orderDetails.orderItems.map((item) => (
                  <tr
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="border-b border-gray-200"
                  >
                    <td className="py-3 px-2 sm:px-4">
                      <div className="flex items-center min-w-40 sm:min-w-48">
                        <img
                          src={item.image || PRODUCT_PLACEHOLDER}
                          alt={item.name}
                          className="w-10 h-12 sm:w-12 sm:h-12 shrink-0 object-cover rounded-md mr-2 sm:mr-4"
                          onError={handleProductImageError}
                        />
                        <div>
                          <Link
                            to={`/product/${item.productId}`}
                            className="text-blue-500 hover:underline"
                          >
                            {item.name}
                          </Link>

                          <p className="text-sm text-gray-500">
                            Size: {item.size || "N/A"}
                          </p>

                          <p className="text-sm text-gray-500">
                            Color: {item.color || "N/A"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-4">Rs. {item.price}</td>
                    <td className="py-2 px-4">{item.quantity}</td>
                    <td className="py-2 px-4">
                      Rs. {item.price * item.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Order Total Summary */}
          {/* Mobile Product List */}
          <div className="lg:hidden">
            {orderDetails.orderItems.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex items-start justify-between gap-2 sm:gap-4 py-4 border-b border-gray-200"
              >
                <div className="flex flex-1 min-w-0 items-start gap-2 sm:gap-4">
                  <Link
                    to={`/product/${item.productId}`}
                    className="relative shrink-0"
                  >
                    <img
                      src={item.image || PRODUCT_PLACEHOLDER}
                      alt={item.name}
                      className="w-14 h-20 sm:w-20 sm:h-24 object-cover rounded-md border border-gray-200"
                      onError={handleProductImageError}
                    />

                    <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 flex items-center justify-center bg-gray-600 text-white text-xs font-medium rounded-full">
                      {item.quantity}
                    </span>
                  </Link>

                  <div className="min-w-0">
                    <Link
                      to={`/product/${item.productId}`}
                      className="text-sm sm:text-base font-semibold hover:underline wrap-break-words"
                    >
                      {item.name}
                    </Link>

                    <p className="text-xs sm:text-sm text-gray-500 mt-1 wrap-break-words">
                      Size: {item.size || "N/A"}
                    </p>

                    <p className="text-xs sm:text-sm text-gray-500 mt-1 wrap-break-words">
                      Color: {item.color || "N/A"}
                    </p>

                    <p className="text-xs sm:text-sm text-gray-600 mt-1">
                      Rs. {item.price.toFixed(2)} × {item.quantity}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-sm sm:text-base font-semibold whitespace-nowrap">
                    Rs. {(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end mt-6 mb-8">
            <div className="w-full sm:w-72 space-y-3">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>Rs. {orderDetails.totalPrice.toLocaleString()}</span>
              </div>

              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>Free</span>
              </div>

              <div className="flex justify-between border-t border-gray-300 pt-3 text-lg font-bold">
                <span>Grand Total</span>
                <span>Rs. {orderDetails.totalPrice.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderDetailsPage;
