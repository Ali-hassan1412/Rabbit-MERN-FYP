import { FiTruck, FiCreditCard, FiPackage } from "react-icons/fi";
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
];

const FeaturesSection = () => {
  return (
    <section className="py-10 sm:py-16 px-4 bg-white">
      <div className="container mx-auto">
        {/* Section Heading */}
        <div className="text-center mb-8 sm:mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold mb-3">
            Why Shop With Rabbit?
          </h2>

          <p className="text-gray-600 text-sm sm:text-base">
            A simple and convenient online shopping experience.
          </p>
        </div>

        {/* Feature Cards */}
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
          {features.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="border border-gray-200 rounded-lg p-4 sm:p-6 text-center"
            >
              <Icon className="w-8 h-8 mx-auto mb-4" />

              <h3 className="font-semibold text-sm sm:text-lg mb-2">{title}</h3>

              <p className="text-gray-600 text-xs sm:text-sm leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* Explore Features Button */}
        <div className="text-center mt-8">
          <Link
            to="/features"
            className="inline-block bg-black text-white px-6 py-3 rounded-md hover:bg-gray-800 transition-colors"
          >
            Explore All Features
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
