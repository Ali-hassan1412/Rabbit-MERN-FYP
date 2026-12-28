import { useState } from "react";
import { Link } from "react-router-dom";

const faqs = [
  {
    question: "How do I place an order?",
    answer:
      "Browse our collections, select your preferred size and color, add the product to your cart and proceed to checkout.",
  },
  {
    question: "What payment methods do you accept?",
    answer: "We currently accept Cash on Delivery (COD).",
  },
  {
    question: "Is delivery free?",
    answer: "Yes, we offer free delivery on all orders.",
  },
  {
    question: "How can I track my order?",
    answer:
      "Log in to your account and visit your profile to view your orders and their current status.",
  },
  {
    question: "Do I need an account to place an order?",
    answer:
      "Yes. You can browse products as a guest, but you need an account to complete checkout.",
  },
  {
    question: "How can I check product availability?",
    answer:
      "Product availability is displayed on the product details page. Out-of-stock products cannot be added to your cart.",
  },
];

const FAQs = () => {
  const [openFAQs, setOpenFAQs] = useState([]);

  const toggleFAQ = (index) => {
    setOpenFAQs((prev) =>
      prev.includes(index)
        ? prev.filter((item) => item !== index)
        : [...prev, index],
    );
  };
  return (
    <section className="container mx-auto px-4 py-10 sm:py-16">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-center mb-3">
          Frequently Asked Questions
        </h1>

        <p className="text-gray-600 text-sm sm:text-base text-center mb-8">
          Find answers to common questions about shopping with Rabbit.
        </p>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFAQs.includes(index);

            return (
              <div
                key={faq.question}
                className="border border-gray-200 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => toggleFAQ(index)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                  className="flex items-center justify-between gap-4 p-4 w-full text-left font-medium cursor-pointer"
                >
                  {faq.question}

                  <span
                    aria-hidden="true"
                    className={`text-xl shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
                      isOpen ? "rotate-180" : "rotate-0"
                    }`}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>

                <div
                  id={`faq-answer-${index}`}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden min-h-0">
                    <p className="px-4 pb-4 text-sm leading-relaxed text-gray-600">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <p className="text-gray-600 mb-3">Still have a question?</p>

          <Link
            to="/contact"
            className="inline-block bg-black text-white px-6 py-3 rounded-md hover:bg-gray-800 transition-colors"
          >
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FAQs;
