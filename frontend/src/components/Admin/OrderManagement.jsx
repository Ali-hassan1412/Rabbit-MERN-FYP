import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  fetchAllOrders,
  updateOrderStatus,
} from "../../redux/slices/adminOrderSlice";

const OrderManagement = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const updateLock = useRef(false);
  const confirmationRef = useRef(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const statusColors = {
    Processing: "bg-blue-100 text-blue-700",
    Shipped: "bg-yellow-100 text-yellow-700",
    Delivered: "bg-green-100 text-green-700",
    Cancelled: "bg-red-100 text-red-700",
  };

  const allowedStatuses = {
    Processing: ["Processing", "Shipped", "Delivered", "Cancelled"],
    Shipped: ["Shipped", "Delivered"],
    Delivered: ["Delivered"],
    Cancelled: ["Cancelled"],
  };

  const { user } = useSelector((state) => state.auth);
  const { orders, loading, error } = useSelector((state) => state.adminOrders);

  useEffect(() => {
    return () => {
      confirmationRef.current?.();
    };
  }, [user?._id]);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/");
    } else {
      dispatch(fetchAllOrders());
    }
  }, [dispatch, user, navigate]);

  const confirmStatusChange = (order, status) => {
    return new Promise((resolve) => {
      const isDelivery = status === "Delivered";
      let settled = false;

      const finish = (confirmed) => {
        if (settled) return;

        settled = true;
        confirmationRef.current = null;
        toast.dismiss(toastId);
        resolve(confirmed);
      };

      const toastId = toast.custom(
        () => (
          <div className="w-full bg-black text-white border border-gray-700 rounded-xl shadow-xl p-4">
            <h3
              className={`text-base font-semibold ${
                isDelivery ? "text-green-400" : "text-red-400"
              }`}
            >
              {isDelivery ? "Confirm Delivery" : "Cancel Order?"}
            </h3>

            <p className="text-xs text-gray-400 mt-2 break-all">
              Order #{order._id}
            </p>

            <p className="text-sm text-gray-200 mt-2 leading-relaxed">
              {isDelivery
                ? `Confirm that the order has been delivered and COD payment of Rs. ${order.totalPrice.toFixed(2)} has been collected.`
                : order.stockDeducted && !order.stockRestored
                  ? "This order will be cancelled and its inventory will automatically be restored. This action cannot be reversed."
                  : "This order will be cancelled without automatic inventory restoration. This action cannot be reversed."}
            </p>

            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                onClick={() => finish(false)}
                className="bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium py-2 px-3 rounded-lg cursor-pointer"
              >
                Go Back
              </button>

              <button
                onClick={() => finish(true)}
                className={`text-white text-sm font-medium py-2 px-3 rounded-lg cursor-pointer ${
                  isDelivery
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {isDelivery ? "Confirm Delivery" : "Cancel Order"}
              </button>
            </div>
          </div>
        ),
        {
          duration: Infinity,
          dismissible: false,
          onDismiss: () => finish(false),
        },
      );

      confirmationRef.current = () => finish(false);
    });
  };

  const handleStatusChange = async (order, status) => {
    if (
      updateLock.current ||
      order.status === status ||
      order.isDelivered ||
      ["Delivered", "Cancelled"].includes(order.status)
    ) {
      return;
    }

    if (!allowedStatuses[order.status]?.includes(status)) {
      toast.error("Invalid order status transition.", {
        duration: 3000,
      });
      return;
    }

    if (status === "Cancelled" && order.isPaid) {
      toast.error("Paid orders require a refund before cancellation.");
      return;
    }

    updateLock.current = true;
    setUpdatingOrderId(order._id);

    try {
      if (
        (status === "Delivered" && order.paymentMethod === "COD") ||
        status === "Cancelled"
      ) {
        setIsConfirming(true);

        const confirmed = await confirmStatusChange(order, status);

        setIsConfirming(false);

        if (!confirmed) return;
      }

      const updatedOrder = await dispatch(
        updateOrderStatus({ id: order._id, status }),
      ).unwrap();

      toast.success(
        status === "Cancelled"
          ? updatedOrder.stockRestored
            ? "Order cancelled and inventory restored."
            : "Order cancelled successfully."
          : `Order marked as ${status}.`,
        {
          duration: 3000,
        },
      );
    } catch (error) {
      toast.error(
        typeof error === "string"
          ? error
          : error?.message || "Unable to update order status.",
        { duration: 3000 },
      );

      dispatch(fetchAllOrders());
    } finally {
      updateLock.current = false;
      setUpdatingOrderId(null);
      setIsConfirming(false);
    }
  };

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="max-w-7xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6">Order Management</h2>

      <div className="overflow-x-auto shadow-md sm:rounded-lg border border-gray-300">
        <table className="min-w-full text-left text-gray-500">
          <thead className="bg-gray-200 text-xs uppercase text-gray-700">
            <tr>
              <th className="py-3 px-4">Order ID</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Total Price</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 w-60 min-w-60">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.length > 0 ? (
              orders.map((order) => (
                <tr
                  key={order._id}
                  className="border-b border-gray-200 hover:bg-gray-50"
                >
                  <td className="p-4 font-medium text-gray-900 whitespace-nowrap">
                    #{order._id}
                  </td>
                  <td className="p-4">{order.user?.name || "Deleted User"}</td>
                  <td className="p-4">Rs. {order.totalPrice.toFixed(2)}</td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 rounded-full text-sm font-medium whitespace-nowrap ${
                        order.isPaid
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {order.isPaid ? "Paid" : "Unpaid"}
                    </span>
                  </td>

                  <td className="p-4">
                    <select
                      value={order.status}
                      disabled={
                        updatingOrderId !== null ||
                        order.isDelivered ||
                        ["Delivered", "Cancelled"].includes(order.status)
                      }
                      onChange={(e) =>
                        handleStatusChange(order, e.target.value)
                      }
                      className={`border border-gray-300 text-sm font-medium rounded-lg block p-2.5 cursor-pointer disabled:cursor-not-allowed ${
                        statusColors[order.status] ||
                        "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {(allowedStatuses[order.status] || [order.status]).map(
                        (status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ),
                      )}
                    </select>
                  </td>

                  <td className="p-4 whitespace-nowrap">
                    {order.isDelivered || order.status === "Delivered" ? (
                      <span className="text-green-600 font-medium text-sm">
                        Delivered
                      </span>
                    ) : order.status === "Cancelled" ? (
                      <span className="text-red-600 font-medium text-sm">
                        Cancelled
                      </span>
                    ) : (
                      <button
                        disabled={updatingOrderId !== null}
                        onClick={() => handleStatusChange(order, "Delivered")}
                        className="w-52 bg-green-500 text-white px-3 py-2 rounded hover:bg-green-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
                      >
                        {updatingOrderId === order._id
                          ? isConfirming
                            ? "Awaiting Confirmation..."
                            : "Updating..."
                          : "Mark as Delivered"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="p-4 text-center text-gray-500">
                  No orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default OrderManagement;
