import { Link } from "react-router-dom";
import mensCollectionImg from "../../assets/mens-collection.webp";
import womensCollectionImg from "../../assets/womens-collection.webp";

const GenderCollectionSection = () => {
  return (
    <section className="py-8 sm:py-12 lg:py-16 px-4 lg:px-0">
      <div className="container mx-auto grid grid-cols-2 gap-3 sm:gap-5 lg:gap-8">
        {/* Women's Collection */}
        <div className="relative min-w-0">
          <img
            src={womensCollectionImg}
            alt="Women's Collection"
            className="w-full aspect-2/3 lg:aspect-auto lg:h-175 object-cover"
          />
          <div className="absolute bottom-3 left-3 right-3 max-w-48 sm:bottom-4 sm:left-4 sm:right-4 sm:max-w-60 lg:bottom-8 lg:left-8 lg:right-8 lg:max-w-72 bg-white p-2 sm:p-3 lg:p-4">
            <h2 className="text-[clamp(9px,2.9vw,14px)] sm:text-base md:text-lg lg:text-2xl font-bold text-gray-900 leading-tight whitespace-nowrap mb-1 sm:mb-2 lg:mb-3">
              Women's Collection
            </h2>
            <Link
              to="/collections/all?gender=Women"
              className="text-xs sm:text-sm lg:text-base text-gray-900 hover:underline"
            >
              Shop Now
            </Link>
          </div>
        </div>

        {/* Men's Collection */}
        <div className="relative min-w-0">
          <img
            src={mensCollectionImg}
            alt="Men's Collection"
            className="w-full aspect-[2/3] lg:aspect-auto lg:h-175 object-cover"
          />
          <div className="absolute bottom-3 left-3 right-3 max-w-48 sm:bottom-4 sm:left-4 sm:right-4 sm:max-w-60 lg:bottom-8 lg:left-8 lg:right-8 lg:max-w-72 bg-white p-2 sm:p-3 lg:p-4">
            <h2 className="text-[clamp(9px,2.9vw,14px)] sm:text-base md:text-lg lg:text-2xl font-bold text-gray-900 leading-tight whitespace-nowrap mb-1 sm:mb-2 lg:mb-3">
              Men's Collection
            </h2>
            <Link
              to="/collections/all?gender=Men"
              className="text-xs sm:text-sm lg:text-base text-gray-900 hover:underline"
            >
              Shop Now
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GenderCollectionSection;
