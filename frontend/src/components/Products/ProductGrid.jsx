import { Link } from "react-router-dom";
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {products.map((product, index) => (
        <Link key={index} to={`/product/${product._id}`} className="block">
          <div className="bg-white p-4 rounded">
            <div className="w-full h-96 mb-4">
              <img
                src={product.images[0].url}
                alt={product.images[0].altText || product.name}
                className="w-full h-full object-cover rounded-lg"
                onError={(e) => {
                  e.currentTarget.src =
                    "https://placehold.co/500x500?text=Product+Image";
                }}
              />
            </div>
            <h3 className="text-sm mb-2">{product.name}</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm">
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
