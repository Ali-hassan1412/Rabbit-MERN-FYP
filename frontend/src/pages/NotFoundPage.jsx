import { Link } from "react-router-dom";

const NotFoundPage = () => {
  return (
    <section className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="text-7xl sm:text-8xl lg:text-9xl font-bold text-gray-900">
        404
      </h1>

      <h2 className="text-2xl sm:text-3xl font-semibold mt-4">
        Page Not Found
      </h2>

      <p className="text-gray-600 max-w-md mt-3 mb-8">
        Sorry, the page you are looking for does not exist or may have been
        moved.
      </p>

      <Link
        to="/"
        replace
        className="bg-black text-white px-6 py-3 rounded-md font-medium hover:bg-gray-800 transition-colors"
      >
        Back to Home
      </Link>
    </section>
  );
};

export default NotFoundPage;
