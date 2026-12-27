import { Link } from "react-router-dom";

const AboutUs = () => {
  return (
    <section className="container mx-auto px-4 py-10 sm:py-16">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-2xl sm:text-3xl font-bold mb-3">About Rabbit</h1>

          <p className="text-gray-600">Discover your everyday style.</p>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-semibold mb-3">Who We Are</h2>

            <p className="text-gray-600 leading-relaxed">
              Rabbit is an online fashion store designed to make shopping simple
              and convenient. Our collections include men's and women's clothing
              for everyday wear and different style preferences.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold mb-3">Our Mission</h2>

            <p className="text-gray-600 leading-relaxed">
              Our mission is to provide an accessible online shopping experience
              where customers can easily discover products, explore collections
              and place orders.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold mb-3">
              Our Shopping Experience
            </h2>

            <p className="text-gray-600 leading-relaxed">
              From product browsing and filtering to shopping cart management
              and Cash on Delivery checkout, Rabbit brings essential shopping
              features together in one responsive platform.
            </p>
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link
            to="/collections/all"
            className="inline-block bg-black text-white px-6 py-3 rounded-md hover:bg-gray-800 transition-colors"
          >
            Shop Now
          </Link>
        </div>
      </div>
    </section>
  );
};

export default AboutUs;
