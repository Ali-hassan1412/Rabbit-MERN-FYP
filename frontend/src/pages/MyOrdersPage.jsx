import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { fetchUserOrders } from "../redux/slices/orderSlice";
import { getOrderStatus } from "../utils/orderStatus";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../utils/productImage";

const MyOrdersPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { orders, loading, error } = useSelector((state) => state.orders);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (user && localStorage.getItem("userToken")) {
      dispatch(fetchUserOrders());
    }
  }, [dispatch, user]);

  const handleRowClick = (orderId) => {
    // Navigate to the order details page for the clicked order
    navigate(`/order/${orderId}`);
  };

  if (!user) return null;
  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="w-full min-w-0">
      <h2 className="text-xl sm:text-2xl font-bold mb-6">My Orders</h2>
      {/* Mobile Order Cards */}
      <div className="lg:hidden space-y-4">
        {orders.length > 0 ? (
          orders.map((order) => (
            <div
              key={order._id}
              className="border border-gray-200 rounded-lg p-4 shadow-sm bg-white"
            >
              {/* Order ID and Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs text-gray-500">Order ID</p>

                <span
                  className={`${getOrderStatus(order).color} px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap`}
                >
                  {getOrderStatus(order).label}
                </span>
              </div>

              <p className="text-sm font-semibold wrap-break-words">
                #{order._id}
              </p>

              <p className="text-xs text-gray-500 mt-1">
                {new Date(order.createdAt).toLocaleDateString()}{" "}
                {new Date(order.createdAt).toLocaleTimeString()}
              </p>

              {/* Order Summary */}
              <div className="flex items-center gap-3 border-t border-gray-200 mt-3 pt-3">
                <img
                  src={order.orderItems?.[0]?.image || PRODUCT_PLACEHOLDER}
                  alt={order.orderItems?.[0]?.name || "Order product"}
                  className="w-20 h-28 sm:w-24 sm:h-32 shrink-0 object-cover rounded-md"
                  onError={handleProductImageError}
                />

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {(order.orderItems || []).reduce(
                      (total, item) => total + item.quantity,
                      0,
                    )}{" "}
                    item(s)
                  </p>

                  <p className="text-xs text-gray-500 mt-1 wrap-break-words">
                    {order.shippingAddress
                      ? `${order.shippingAddress.city}, ${order.shippingAddress.country}`
                      : "N/A"}
                  </p>

                  <p className="text-base font-semibold mt-2">
                    Rs. {order.totalPrice.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* View Order */}
              <button
                type="button"
                onClick={() => handleRowClick(order._id)}
                className="w-full mt-4 border border-gray-300 rounded-md py-2.5 text-sm font-medium hover:bg-gray-100 transition cursor-pointer"
              >
                View Order Details &rarr;
              </button>
            </div>
          ))
        ) : (
          <p className="text-center text-gray-500 py-6">You have no orders</p>
        )}
      </div>
      <div className="hidden lg:block relative shadow-md rounded-lg overflow-x-auto">
        <table className="min-w-full text-left text-gray-500">
          <thead className="bg-gray-300 text-xs uppercase text-gray-700">
            <tr>
              <th className="py-2 px-4 sm:py-3">Image</th>
              <th className="py-2 px-4 sm:py-3">Order ID</th>
              <th className="py-2 px-4 sm:py-3">Created </th>
              <th className="py-2 px-4 sm:py-3">Shipping Address</th>
              <th className="py-2 px-4 sm:py-3">Items</th>
              <th className="py-2 px-4 sm:py-3">Price</th>
              <th className="py-2 px-4 sm:py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.length > 0 ? (
              orders.map((order) => (
                <tr
                  key={order._id}
                  onClick={() => handleRowClick(order._id)}
                  className="border-b border-b-gray-400 hover:border-gray-300 cursor-pointer"
                >
                  <td className="py-2 px-2 sm:py-2 sm:px-4">
                    <img
                      src={order.orderItems?.[0]?.image || PRODUCT_PLACEHOLDER}
                      alt={order.orderItems?.[0]?.name || "Order product"}
                      className="w-24 h-30 min-w-24 object-cover rounded-lg"
                      onError={handleProductImageError}
                    />
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4 font-medium text-gray-900 whitespace-nowrap">
                    #{order._id}
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4">
                    {new Date(order.createdAt).toLocaleDateString()} &nbsp;
                    {new Date(order.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4">
                    {order.shippingAddress
                      ? `${order.shippingAddress.city}, ${order.shippingAddress.country}`
                      : "N/A"}
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4">
                    {order.orderItems.reduce(
                      (total, item) => total + item.quantity,
                      0,
                    )}
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4">
                    Rs.{order.totalPrice}
                  </td>
                  <td className="py-2 px-2 sm:py-4 sm:px-4">
                    <span
                      className={`${getOrderStatus(order).color} px-2 py-1 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap`}
                    >
                      {getOrderStatus(order).label}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-4 px-4 text-center text-gray-500">
                  You have no orders
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MyOrdersPage;
