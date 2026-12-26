export const getOrderStatus = (order) => {
  const statuses = {
    Processing: {
      label: "Pending Delivery",
      color: "bg-yellow-100 text-yellow-700",
    },
    Shipped: {
      label: "Shipped",
      color: "bg-blue-100 text-blue-700",
    },
    Delivered: {
      label: "Delivered",
      color: "bg-green-100 text-green-700",
    },
    Cancelled: {
      label: "Cancelled",
      color: "bg-red-100 text-red-700",
    },
  };

  return (
    statuses[order.status] || {
      label: "Unknown Status",
      color: "bg-gray-100 text-gray-700",
    }
  );
};
