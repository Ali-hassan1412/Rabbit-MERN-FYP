import { Link } from "react-router-dom";
import {
  getProductImage,
  handleProductImageError,
} from "../../utils/productImage";
import {
  hasValidDiscount,
  getEffectivePrice,
  getDiscountPercentage,
} from "../../utils/productPricing";

const ProductGrid = ({ products, loading, error }) => {
  if (loading) {
    return <p>Loading...</p>;
  }

  if (error) {
    return <p>Error: {error}</p>;
  }
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
      {products.map((product) => (
        <Link
          key={product._id}
          to={`/product/${product._id}`}
          className="block"
        >
          <div className="bg-white p-2 sm:p-3 lg:p-4 rounded">
            <div className="w-full aspect-3/4 lg:aspect-auto lg:h-96 mb-2 sm:mb-4">
              <img
                src={getProductImage(product)}
                alt={product.images?.[0]?.altText || product.name}
                className="w-full h-full object-cover rounded-lg"
                onError={handleProductImageError}
              />
            </div>
            <h3 className="text-xs sm:text-sm mb-1 sm:mb-2 wrap-break-words">
              {product.name}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm">
              <span className="font-medium text-gray-900">
                Rs. {getEffectivePrice(product).toFixed(2)}
              </span>

              {hasValidDiscount(product) && (
                <>
                  <span className="text-gray-400 line-through">
                    Rs. {product.price.toFixed(2)}
                  </span>

                  <span className="text-green-600 text-xs font-medium">
                    {getDiscountPercentage(product)}% OFF
                  </span>
                </>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default ProductGrid;
