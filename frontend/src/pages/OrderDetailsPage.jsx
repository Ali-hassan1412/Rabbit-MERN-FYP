import { Link, useParams } from "react-router-dom";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchOrderDetails } from "../redux/slices/orderSlice";
import { getOrderStatus } from "../utils/orderStatus";

const OrderDetailsPage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { orderDetails, loading, error } = useSelector((state) => state.orders);

  useEffect(() => {
    dispatch(fetchOrderDetails(id));
  }, [dispatch, id]);

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">Order Details</h2>
      {!orderDetails || orderDetails._id !== id ? (
        <p>No order details found.</p>
      ) : (
        <div className="p-4 sm:p-6 rounded-lg border border-gray-300">
          {/* Order Info */}
          <div className="flex flex-col sm:flex-row justify-between mb-8">
            <div>
              <h3 className="text-lg md:text-xl font-semibold">
                Order ID: #{orderDetails._id}
              </h3>
              <p className="text-gray-600">
                {new Date(orderDetails.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="flex flex-col items-start sm:items-end mt-4 sm:mt-0">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 mb-8">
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
          <div className="overflow-x-auto">
            <h4 className="text-lg font-semibold mb-4">Products</h4>
            <table className="min-w-full text-gray-600 mb-4">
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
                    <td className="py-2 px-4 flex items-center">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 object-cover rounded-lg mr-4 hidden sm:block"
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

          {/* Order Navigation */}
          <Link to="/profile" className="text-blue-500 hover:underline">
            ← Back to Profile
          </Link>
        </div>
      )}
    </div>
  );
};

export default OrderDetailsPage;
