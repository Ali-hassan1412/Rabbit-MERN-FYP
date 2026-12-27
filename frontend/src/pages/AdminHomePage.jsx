import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { fetchAdminProducts } from "../redux/slices/adminProductSlice";
import { fetchAllOrders } from "../redux/slices/adminOrderSlice";

const AdminHomePage = () => {
  const dispatch = useDispatch();

  const statusColors = {
    Processing: "bg-blue-100 text-blue-700",
    Shipped: "bg-yellow-100 text-yellow-700",
    Delivered: "bg-green-100 text-green-700",
    Cancelled: "bg-red-100 text-red-700",
  };
  const {
    products,
    loading: productsLoading,
    error: productsError,
  } = useSelector((state) => state.adminProducts);
  const {
    orders,
    totalOrders,
    totalSales,
    loading: ordersLoading,
    error: ordersError,
  } = useSelector((state) => state.adminOrders);

  useEffect(() => {
    dispatch(fetchAdminProducts());
    dispatch(fetchAllOrders());
  }, [dispatch]);

  return (
    <div className="max-w-7xl mx-auto w-full min-w-0">
      <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold mb-4 sm:mb-6">
        Admin Dashboard
      </h1>
      {productsLoading || ordersLoading ? (
        <p>Loading...</p>
      ) : productsError ? (
        <p className="text-red-500">Error fetching products: {productsError}</p>
      ) : ordersError ? (
        <p className="text-red-500">Error fetching orders: {ordersError}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
          {/* Revenue */}
          <div className="p-4 shadow-md rounded-lg border border-gray-200">
            <h2 className="text-xl font-semibold">Revenue</h2>
            <p className="text-2xl">Rs. {totalSales.toFixed(2)}</p>
            <p className="text-sm text-gray-500 mt-1">Collected payments</p>
          </div>

          {/* Orders */}
          <div className="p-4 shadow-md rounded-lg border border-gray-200">
            <h2 className="text-xl font-semibold">Total Orders</h2>
            <p className="text-2xl">{totalOrders}</p>
            <Link to="/admin/orders" className="text-blue-500 hover:underline">
              Manage Orders
            </Link>
          </div>

          {/* Products */}
          <div className="p-4 shadow-md rounded-lg border border-gray-200">
            <h2 className="text-xl font-semibold">Total Products</h2>
            <p className="text-2xl">{products.length}</p>
            <Link
              to="/admin/products"
              className="text-blue-500 hover:underline"
            >
              Manage Products
            </Link>
          </div>
        </div>
      )}

      {/* Recent Orders */}
      <div className="mt-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg sm:text-2xl font-bold">Recent Orders</h2>

          <Link
            to="/admin/orders"
            className="text-blue-500 hover:underline text-sm font-medium"
          >
            View All Orders
          </Link>
        </div>
        {/* Mobile Recent Orders */}
        <div className="lg:hidden space-y-3">
          {orders.length > 0 ? (
            orders.slice(0, 10).map((order) => (
              <div
                key={order._id}
                className="border border-gray-200 rounded-lg p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="text-xs text-gray-500">Order ID</p>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      statusColors[order.status] || "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <Link
                  to={`/order/${order._id}`}
                  className="block text-sm font-semibold text-gray-900 wrap-break-words hover:underline transition"
                >
                  #{order._id}
                </Link>

                <div className="border-t border-gray-200 mt-3 pt-3 space-y-2">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-500">Customer</span>
                    <span className="font-medium text-right min-w-0 wrap-break-words">
                      {order.user?.name || "Deleted User"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-500">Total Price</span>
                    <span className="font-semibold">
                      Rs. {order.totalPrice.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">Payment</span>

                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        order.isPaid
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {order.isPaid ? "Paid" : "Unpaid"}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-gray-500 py-6">
              No recent orders found.
            </p>
          )}
        </div>
        <div className="hidden lg:block overflow-x-auto shadow-md rounded-lg border border-gray-300">
          <table className="min-w-full text-left text-gray-500">
            <thead className="bg-gray-200 text-xs uppercase text-gray-700">
              <tr>
                <th className="py-3 px-4 ">Order ID</th>
                <th className="py-3 px-4 ">User</th>
                <th className="py-3 px-4 ">Total Price</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length > 0 ? (
                orders.slice(0, 10).map((order) => (
                  <tr
                    key={order._id}
                    className="border-b border-gray-200 hover:bg-gray-50"
                  >
                    <td className="p-4 font-medium text-gray-900 whitespace-nowrap">
                      <Link
                        to={`/order/${order._id}`}
                        className="hover:underline transition"
                      >
                        #{order._id}
                      </Link>
                    </td>

                    <td className="p-4">
                      {order.user?.name || "Deleted User"}
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      Rs. {order.totalPrice.toFixed(2)}
                    </td>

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
                      <span
                        className={`px-2 py-1 rounded-full text-sm font-medium whitespace-nowrap ${
                          statusColors[order.status] ||
                          "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-gray-500">
                    No recent orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default AdminHomePage;
