import { useEffect, useRef, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  getProductImage,
  handleProductImageError,
} from "../../utils/productImage";
import {
  hasValidDiscount,
  getEffectivePrice,
  getDiscountPercentage,
} from "../../utils/productPricing";

const NewArrivals = () => {
  const scrollRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Fetching images from backend
  const [newArrivals, setNewArrivals] = useState([]);

  useEffect(() => {
    const fetchNewArrivals = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL}/api/products/new-arrivals`,
        );
        setNewArrivals(response.data);
      } catch (error) {
        console.error(error);
      }
    };
    fetchNewArrivals();
  }, []);

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = x - startX;
    scrollRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const scroll = (direction) => {
    const container = scrollRef.current;

    if (!container || !container.firstElementChild) return;

    const cardWidth = container.firstElementChild.getBoundingClientRect().width;

    const gap = parseFloat(getComputedStyle(container).columnGap) || 0;

    const scrollAmount = cardWidth + gap;

    container.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  //   Update Scroll Buttons
  const updateScrollButtons = () => {
    const container = scrollRef.current;

    if (container) {
      const leftScroll = container.scrollLeft;
      const rightScrollable =
        container.scrollWidth - container.clientWidth - leftScroll > 1;

      setCanScrollLeft(leftScroll > 1);
      setCanScrollRight(rightScrollable);
    }
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (container) {
      container.addEventListener("scroll", updateScrollButtons);
      window.addEventListener("resize", updateScrollButtons);

      updateScrollButtons();

      return () => {
        container.removeEventListener("scroll", updateScrollButtons);
        window.removeEventListener("resize", updateScrollButtons);
      };
    }
  }, [newArrivals]);
  return (
    <section className="py-10 sm:py-12 lg:py-16 px-4">
      <div className="container mx-auto text-center mb-10 relative">
        <h2 className="text-2xl sm:text-3xl font-bold mb-4">
          Explore New Arrivals
        </h2>
        <p className="text-sm sm:text-base lg:text-lg text-gray-600 mb-14">
          Discover the latest styles straight off the runway, freshly added to
          keep your wardrobe on the cutting edge of fashion.
        </p>

        {/* Scroll Buttons */}
        <div className="absolute right-0 -bottom-11 flex space-x-2">
          <button
            onClick={() => scroll("left")}
            disabled={!canScrollLeft}
            className={`p-2 rounded border border-gray-300 ${
              canScrollLeft
                ? "bg-white text-black cursor-pointer"
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            <FiChevronLeft className="text-2xl" />
          </button>
          <button
            onClick={() => scroll("right")}
            disabled={!canScrollRight}
            className={`p-2 rounded border border-gray-300  ${
              canScrollRight
                ? "bg-white text-black cursor-pointer"
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            <FiChevronRight className="text-2xl" />
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div
        ref={scrollRef}
        className={`container mx-auto overflow-x-auto flex gap-3 sm:gap-4 lg:gap-6 relative ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
      >
        {newArrivals.map((product) => (
          <div
            key={product._id}
            className="w-[75%] sm:w-[48%] lg:w-[30%] shrink-0 relative"
          >
            <Link to={`/product/${product._id}`} className="block">
              <img
                src={getProductImage(product)}
                alt={product.images?.[0]?.altText || product.name}
                className="w-full h-80 sm:h-100 lg:h-125 object-cover rounded-lg"
                draggable="false"
                onError={handleProductImageError}
              />
              <div className="absolute bottom-0 left-0 right-0 bg-black/40 backdrop-blur-md text-white p-3 sm:p-4 rounded-b-lg">
                <h4 className="text-sm sm:text-base font-medium">
                  {product.name}
                </h4>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="font-medium text-white">
                    Rs. {getEffectivePrice(product).toFixed(2)}
                  </span>

                  {hasValidDiscount(product) && (
                    <>
                      <span className="text-gray-200 line-through text-sm">
                        Rs. {product.price.toFixed(2)}
                      </span>

                      <span className="text-green-300 text-xs font-medium">
                        {getDiscountPercentage(product)}% OFF
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
};

export default NewArrivals;
