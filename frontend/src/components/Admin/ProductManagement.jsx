import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { HiOutlineMagnifyingGlass, HiOutlineXMark } from "react-icons/hi2";
import {
  deleteProduct,
  fetchAdminProducts,
} from "../../redux/slices/adminProductSlice";

const InventorySummary = ({ product }) => {
  const isVariant = product.inventoryMode === "variant";
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const stock = product.countInStock ?? 0;
  return (
    <div className="flex flex-col items-start gap-1">
      <span
        className={`px-2.5 py-1 rounded-full text-xs font-medium ${stock > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
      >
        {stock > 0 ? `${stock} in stock` : "Out of stock"}
      </span>
      <span className="text-xs text-gray-500">
        {isVariant
          ? `${variants.filter((v) => v.stock > 0).length}/${variants.length} variants in stock`
          : "Legacy inventory"}
      </span>
    </div>
  );
};

const ProductManagement = () => {
  const dispatch = useDispatch();
  const deleteLock = useRef(false);
  const deleteToastRef = useRef(null);
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [deleteStatus, setDeleteStatus] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const { products, loading, error } = useSelector(
    (state) => state.adminProducts,
  );

  useEffect(() => {
    dispatch(fetchAdminProducts());

    return () => {
      deleteLock.current = false;

      if (deleteToastRef.current !== null) {
        toast.dismiss(deleteToastRef.current);
        deleteToastRef.current = null;
      }
    };
  }, [dispatch]);

  const handleDelete = (product) => {
    if (deleteLock.current) return;

    deleteLock.current = true;
    setDeletingProductId(product._id);
    setDeleteStatus("confirming");

    deleteToastRef.current = toast.custom(
      (t) => (
        <div className="w-full bg-black text-white border border-gray-700 rounded-xl p-4 shadow-lg">
          <h3 className="text-lg font-semibold text-red-400 mb-2">
            Delete Product?
          </h3>

          <p className="font-medium mb-2">{product.name}</p>

          <p className="text-sm text-gray-300 mb-4">
            Are you sure you want to delete this product? This action cannot be
            undone.
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                deleteLock.current = false;
                setDeletingProductId(null);
                setDeleteStatus(null);
                toast.dismiss(t);
              }}
              className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-2 rounded-md cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={async () => {
                if (deleteLock.current !== true) return;

                deleteLock.current = "deleting";
                setDeleteStatus("deleting");
                toast.dismiss(t);

                try {
                  await dispatch(deleteProduct(product._id)).unwrap();

                  toast.success("Product deleted successfully.", {
                    duration: 2000,
                  });
                } catch (error) {
                  toast.error(error?.message || "Failed to delete product.", {
                    duration: 3000,
                  });
                } finally {
                  deleteLock.current = false;
                  setDeletingProductId(null);
                  setDeleteStatus(null);
                }
              }}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-md cursor-pointer"
            >
              Delete Product
            </button>
          </div>
        </div>
      ),
      {
        duration: Infinity,
        dismissible: false,
        onDismiss: () => {
          if (deleteLock.current === true) {
            deleteLock.current = false;
            setDeletingProductId(null);
            setDeleteStatus(null);
          }
        },
      },
    );
  };

  if (loading) return <p>Loading...</p>;
  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
  );
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="max-w-7xl mx-auto w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold">Product Management</h2>

        <Link
          to="/admin/products/add"
          className="w-full sm:w-auto text-center bg-green-500 text-white px-4 py-2.5 rounded-md hover:bg-green-600 transition-colors text-sm sm:text-base font-medium"
        >
          + Add Product
        </Link>
      </div>
      {/* Product Search */}
      <div className="mb-6">
        <div className="relative w-full sm:max-w-md">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search products by name..."
            aria-label="Search products by name"
            className="w-full border border-gray-300 rounded-md py-2.5 pl-10 pr-10 text-base outline-none focus:ring-1 focus:ring-black"
          />

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black cursor-pointer"
            >
              <HiOutlineXMark className="w-5 h-5" />
            </button>
          )}
        </div>

        <p className="text-sm text-gray-500 mt-2">
          Showing {filteredProducts.length} of {products.length} products
        </p>
      </div>

      {/* Mobile Product Cards */}
      <div className="lg:hidden space-y-3">
        {filteredProducts.length > 0 ? (
          filteredProducts.map((product) => (
            <div
              key={product._id}
              className="border border-gray-200 rounded-lg p-4 shadow-sm bg-white"
            >
              {/* Product Name */}
              <Link
                to={`/product/${product._id}`}
                className="text-base font-semibold hover:underline wrap-break-words"
              >
                {product.name}
              </Link>

              {/* Product Information */}
              <div className="border-t border-gray-200 mt-3 pt-3 space-y-2">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-gray-500">Price</span>
                  <span className="font-semibold">
                    Rs. {product.price.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-gray-500">SKU</span>
                  <span className="font-medium text-right min-w-0 wrap-break-words">
                    {product.sku}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-3 text-sm">
                  <span className="text-gray-500">Stock</span>

                  <InventorySummary product={product} />
                </div>
              </div>

              {/* Product Actions */}
              <div className="grid grid-cols-2 gap-3 mt-4">
                <Link
                  to={`/admin/products/${product._id}/edit`}
                  onClick={(e) => {
                    if (deleteLock.current) {
                      e.preventDefault();
                    }
                  }}
                  aria-disabled={deletingProductId !== null}
                  tabIndex={deletingProductId !== null ? -1 : 0}
                  className={`bg-yellow-500 text-white text-center py-2.5 rounded-md text-sm font-medium ${
                    deletingProductId !== null
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-yellow-600 cursor-pointer"
                  }`}
                >
                  Edit
                </Link>

                <button
                  type="button"
                  onClick={() => handleDelete(product)}
                  disabled={deletingProductId !== null}
                  className="bg-red-500 text-white py-2.5 rounded-md text-sm font-medium hover:bg-red-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deletingProductId === product._id
                    ? deleteStatus === "confirming"
                      ? "Awaiting..."
                      : "Deleting..."
                    : "Delete"}
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="text-center text-gray-500 py-6">
            {searchTerm.trim()
              ? "No matching products found."
              : "No products found."}
          </p>
        )}
      </div>

      {/* Desktop Product Table */}
      <div className="hidden lg:block overflow-x-auto border border-gray-300 shadow-md rounded-lg">
        <table className="min-w-full text-left text-gray-500">
          <thead className="bg-gray-200 text-xs uppercase text-gray-700">
            <tr>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Price</th>
              <th className="py-3 px-4">SKU</th>
              <th className="py-3 px-4">Inventory</th>
              <th className="py-3 px-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.length > 0 ? (
              filteredProducts.map((product) => (
                <tr
                  key={product._id}
                  className="border-b border-gray-200 hover:bg-gray-50 cursor-pointer"
                >
                  <td className="p-4 font-medium text-gray-900 whitespace-nowrap">
                    <Link
                      to={`/product/${product._id}`}
                      className="hover:underline transition"
                    >
                      {product.name}
                    </Link>
                  </td>
                  <td className="p-4">Rs. {product.price}</td>
                  <td className="p-4">{product.sku}</td>
                  <td className="p-4">
                    <InventorySummary product={product} />
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <Link
                        to={`/admin/products/${product._id}/edit`}
                        onClick={(e) => {
                          if (deleteLock.current) {
                            e.preventDefault();
                          }
                        }}
                        aria-disabled={deletingProductId !== null}
                        tabIndex={deletingProductId !== null ? -1 : 0}
                        className={`bg-yellow-500 text-white px-2 py-1 rounded ${
                          deletingProductId !== null
                            ? "opacity-50 cursor-not-allowed"
                            : "hover:bg-yellow-600 cursor-pointer"
                        }`}
                      >
                        Edit
                      </Link>
                      <button
                        onClick={() => handleDelete(product)}
                        disabled={deletingProductId !== null}
                        className="w-24 shrink-0 bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        {deletingProductId === product._id
                          ? deleteStatus === "confirming"
                            ? "Awaiting..."
                            : "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-500">
                  {searchTerm.trim()
                    ? "No matching products found."
                    : "No products found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductManagement;
