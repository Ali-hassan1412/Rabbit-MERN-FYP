import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useLocation } from "react-router-dom";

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
      navigate("/my-orders", { replace: true });
    }
  }, [isValidOrder, navigate]);

  const calculateEstimatedDelivery = (createdAt) => {
    const orderDate = new Date(createdAt);
    orderDate.setDate(orderDate.getDate() + 10); // Adding 10 days to the order date
    return orderDate.toLocaleDateString();
  };

  if (!isValidOrder) return null;

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white">
      <h1 className="text-4xl font-bold text-center text-emerald-700 mb-8">
        Thank you for your order!
      </h1>

      {order && (
        <div className="p-6 rounded-lg border border-gray-200">
          <div className="flex justify-between mb-20">
            {/* Order ID and Date */}
            <div>
              <h2 className="text-xl font-semibold">Order ID: {order._id}</h2>
              <p className="text-gray-500">
                Order Date: {new Date(order.createdAt).toLocaleDateString()}
              </p>
            </div>

            {/* Estimated Delivery */}
            <div>
              <p className="text-emerald-700 text-sm">
                Estimated Delivery:{" "}
                {calculateEstimatedDelivery(order.createdAt)}
              </p>
            </div>
          </div>

          {/* Ordered Items */}
          <div className="mb-20">
            {order.orderItems.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex items-center mb-4"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-16 h-16 object-cover rounded-md mr-4"
                />
                <div>
                  <h4 className="text-md font-semibold">{item.name}</h4>
                  <p className="text-sm text-gray-500">
                    {item.color} | {item.size}
                  </p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-sm text-gray-500">
                    Rs. {item.price?.toLocaleString()} &times; {item.quantity}
                  </p>

                  <p className="text-md font-medium">
                    Rs. {(item.price * item.quantity).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Payment and Delivery Info */}
          <div className="grid grid-cols-2 gap-8">
            {/* Payment Info */}
            <div>
              <h4 className="text-lg font-semibold mb-2 ">Payment</h4>
              <p className="text-gray-600">
                {order.paymentMethod === "COD"
                  ? "Cash on Delivery (COD)"
                  : order.paymentMethod}
              </p>
            </div>

            {/* Delivery Info */}
            <div className="justify-self-end">
              <h4 className="text-lg font-semibold mb-2">Delivery</h4>
              <p className="text-gray-600">{order.shippingAddress.address}</p>
              <p className="text-gray-600">
                {order.shippingAddress.city}, {order.shippingAddress.country}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderConfirmationPage;
