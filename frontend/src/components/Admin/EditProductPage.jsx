import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useParams, Link } from "react-router-dom";
import { updateProduct } from "../../redux/slices/adminProductSlice";
import ProductForm from "./ProductForm";
import axios from "axios";

const EditProductPage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchProduct = async () => {
      setLoading(true);
      setError(null);
      setProduct(null);

      try {
        const { data } = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL}/api/admin/products/${id}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("userToken")}`,
            },
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setProduct(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.response?.data?.message || "Failed to load product.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchProduct();

    return () => controller.abort();
  }, [id]);

  const handleUpdateProduct = async (productData) => {
    const updatedProduct = await dispatch(
      updateProduct({ id, productData }),
    ).unwrap();

    setProduct(updatedProduct);

    return updatedProduct;
  };

  if (loading) {
    return <p className="p-6">Loading product...</p>;
  }

  if (error || !product) {
    return (
      <div className="p-6">
        <p className="text-red-600 mb-4">{error || "Product not found."}</p>

        <Link to="/admin/products" className="hover:underline">
          &larr; Back to Products
        </Link>
      </div>
    );
  }

  if (product._id !== id) {
    return <p className="p-6">Loading product...</p>;
  }

  return (
    <ProductForm
      key={id}
      initialProduct={product}
      onSubmit={handleUpdateProduct}
      isEdit
    />
  );
};

export default EditProductPage;
