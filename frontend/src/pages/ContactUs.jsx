import { FiPhoneCall, FiHelpCircle, FiPackage } from "react-icons/fi";
import { Link } from "react-router-dom";

const ContactUs = () => {
  return (
    <section className="container mx-auto px-4 py-10 sm:py-16">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-2xl sm:text-3xl font-bold mb-3">Contact Us</h1>

          <p className="text-gray-600 text-sm sm:text-base">
            Need help with your shopping experience?
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border border-gray-200 rounded-lg p-6 text-center">
            <FiPhoneCall className="w-8 h-8 mx-auto mb-4" />

            <h2 className="font-semibold mb-2">Customer Support</h2>

            <p className="text-sm text-gray-600 mb-4">
              Contact us for shopping and order-related questions.
            </p>

            <a href="tel:+923101111329" className="font-medium hover:underline">
              0310-1111-329
            </a>
          </div>

          <div className="border border-gray-200 rounded-lg p-6 text-center">
            <FiHelpCircle className="w-8 h-8 mx-auto mb-4" />

            <h2 className="font-semibold mb-2">Frequently Asked Questions</h2>

            <p className="text-sm text-gray-600 mb-4">
              Find answers to common shopping questions.
            </p>

            <Link to="/faqs" className="font-medium hover:underline">
              View FAQs
            </Link>
          </div>

          <div className="border border-gray-200 rounded-lg p-6 text-center">
            <FiPackage className="w-8 h-8 mx-auto mb-4" />

            <h2 className="font-semibold mb-2">Order Support</h2>

            <p className="text-sm text-gray-600 mb-4">
              View your order history and current order status.
            </p>

            <Link to="/profile" className="font-medium hover:underline">
              View My Orders
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactUs;
