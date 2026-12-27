import {
  FiTruck,
  FiCreditCard,
  FiPackage,
  FiSliders,
  FiShoppingCart,
  FiUser,
} from "react-icons/fi";
import { Link } from "react-router-dom";

const features = [
  {
    icon: FiTruck,
    title: "Free Delivery",
    description: "Enjoy free delivery on all orders.",
  },
  {
    icon: FiCreditCard,
    title: "Cash on Delivery",
    description: "Pay for your order when it arrives.",
  },
  {
    icon: FiPackage,
    title: "Order Tracking",
    description: "View your order status through your account.",
  },
  {
    icon: FiSliders,
    title: "Smart Product Filters",
    description: "Find products by category, size, color, price and more.",
  },
  {
    icon: FiShoppingCart,
    title: "Easy Shopping Cart",
    description:
      "Add, remove and manage your selected products before checkout.",
  },
  {
    icon: FiUser,
    title: "Personal Account",
    description: "Access your profile, order history and order details.",
  },
];

const Features = () => {
  return (
    <section className="container mx-auto px-4 py-10 sm:py-16">
      <div className="text-center mb-10">
        <h1 className="text-2xl sm:text-3xl font-bold mb-3">
          Why Shop With Rabbit?
        </h1>

        <p className="text-gray-600 text-sm sm:text-base">
          A simple and convenient online shopping experience.
        </p>
      </div>

      <div className="max-w-5xl mx-auto grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
        {features.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="border border-gray-200 rounded-lg p-4 sm:p-6 text-center"
          >
            <Icon className="w-8 h-8 mx-auto mb-4" />

            <h2 className="font-semibold text-sm sm:text-lg mb-2">{title}</h2>

            <p className="text-gray-600 text-xs sm:text-sm leading-relaxed">
              {description}
            </p>
          </div>
        ))}
      </div>

      <div className="text-center mt-10">
        <Link
          to="/collections/all"
          className="inline-block bg-black text-white px-6 py-3 rounded-md hover:bg-gray-800 transition-colors"
        >
          Explore Collections
        </Link>
      </div>
    </section>
  );
};

export default Features;
