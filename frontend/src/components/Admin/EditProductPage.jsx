import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  fetchAdminProductDetails,
  updateProduct,
} from "../../redux/slices/productsSlice";
import axios from "axios";
import { toast } from "sonner";

const EditProductPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const { selectedProduct, loading, error } = useSelector(
    (state) => state.products,
  );

  const [productData, setProductData] = useState({
    name: "",
    description: "",
    price: 0,
    discountPrice: "",
    countInStock: 0,
    sku: "",
    category: "",
    brand: "",
    sizes: [],
    colors: [],
    collections: "",
    material: "",
    gender: "",
    images: [],
    isFeatured: false,
    isPublished: false,
  });

  const [sizesInput, setSizesInput] = useState("");
  const [colorsInput, setColorsInput] = useState("");
  const [uploading, setUploading] = useState(false); // Image uploading state
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (id) {
      dispatch(fetchAdminProductDetails(id));
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (selectedProduct) {
      setProductData(selectedProduct);
      setSizesInput(selectedProduct.sizes.join(", "));
      setColorsInput(selectedProduct.colors.join(", "));
    }
  }, [selectedProduct]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setProductData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const parseCommaSeparated = (value) => {
    return [
      ...new Set(
        value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
  };

  const validateForm = () => {
    const newErrors = {};

    if (!productData.name.trim()) newErrors.name = "Product name is required.";

    if (!productData.description.trim())
      newErrors.description = "Description is required.";

    if (
      productData.price === "" ||
      !Number.isFinite(Number(productData.price)) ||
      Number(productData.price) < 0
    )
      newErrors.price = "Please enter a valid price.";

    if (
      productData.discountPrice != null &&
      productData.discountPrice !== "" &&
      (!Number.isFinite(Number(productData.discountPrice)) ||
        Number(productData.discountPrice) <= 0 ||
        Number(productData.discountPrice) >= Number(productData.price))
    ) {
      newErrors.discountPrice =
        "Discount price must be greater than zero and less than the original price.";
    }

    if (
      productData.countInStock === "" ||
      !Number.isInteger(Number(productData.countInStock)) ||
      Number(productData.countInStock) < 0
    )
      newErrors.countInStock = "Please enter a valid stock quantity.";

    if (!productData.sku.trim()) newErrors.sku = "SKU is required.";

    if (!productData.gender) newErrors.gender = "Please select a gender.";

    if (!productData.category) newErrors.category = "Please select a category.";

    if (!productData.collections.trim())
      newErrors.collections = "Collection is required.";

    if (parseCommaSeparated(sizesInput).length === 0)
      newErrors.sizes = "Please add at least one size.";

    if (parseCommaSeparated(colorsInput).length === 0)
      newErrors.colors = "Please add at least one color.";

    if (productData.images.length === 0)
      newErrors.images = "Please add at least one product image.";

    return newErrors;
  };

  const getInputClass = (field) => {
    return `w-full border rounded-md p-2 outline-none transition ${
      errors[field]
        ? "border-red-500 ring-1 ring-red-500 focus:ring-2 focus:ring-red-500"
        : "border-gray-300 focus:ring-1 focus:ring-black"
    }`;
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);

    try {
      setUploading(true);
      const { data } = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/upload`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      setProductData((prevData) => ({
        ...prevData,
        images: [...prevData.images, { url: data.imageUrl, altText: "" }],
      }));
      setUploading(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to upload image.", {
        duration: 2000,
      });
      setUploading(false);
    }
  };

  const handleRemoveImage = (index) => {
    setProductData((prevData) => ({
      ...prevData,
      images: prevData.images.filter((_, i) => i !== index),
    }));
  };

  useEffect(() => {
    if (Object.keys(errors).length === 0) return;

    const currentErrors = validateForm();

    Object.keys(errors).forEach((field) => {
      if (!currentErrors[field]) {
        toast.dismiss(`validation-${field}`);

        setErrors((prevErrors) => {
          const updatedErrors = { ...prevErrors };
          delete updatedErrors[field];
          return updatedErrors;
        });
      }
    });
  }, [productData, sizesInput, colorsInput, errors]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = validateForm();

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const [field, message] = Object.entries(newErrors)[0];

      toast.error(message, {
        id: `validation-${field}`,
        duration: 2000,
      });

      return;
    }

    const updatedProductData = {
      ...productData,
      sizes: parseCommaSeparated(sizesInput),
      colors: parseCommaSeparated(colorsInput),
      discountPrice:
        productData.discountPrice === "" || productData.discountPrice == null
          ? null
          : Number(productData.discountPrice),
    };

    try {
      await dispatch(
        updateProduct({ id, productData: updatedProductData }),
      ).unwrap();

      toast.success("Product updated successfully.", {
        duration: 2000,
      });

      navigate("/admin/products");
    } catch (error) {
      toast.error("Failed to update product.", {
        duration: 4000,
      });
    }
  };

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <div className="max-w-5xl mx-auto p-6 shadow-sm rounded-md border border-gray-300">
      <h2 className="text-3xl font-bold mb-6">Edit Product</h2>
      <form onSubmit={handleSubmit} noValidate>
        {/* Name */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Product Name</label>
          <input
            type="text"
            name="name"
            value={productData.name}
            onChange={handleChange}
            className={getInputClass("name")}
            required
          />
        </div>

        {/* Description */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Description</label>
          <textarea
            name="description"
            value={productData.description}
            onChange={handleChange}
            className={getInputClass("description")}
            rows={4}
            required
          />
        </div>

        {/* Price */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Price</label>
          <input
            type="number"
            name="price"
            value={productData.price}
            onChange={handleChange}
            className={getInputClass("price")}
            min={0}
            step="0.01"
            required
          />
        </div>

        {/* Discount Price */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">
            Discount Price (Optional)
          </label>
          <input
            type="number"
            name="discountPrice"
            value={productData.discountPrice ?? ""}
            onChange={handleChange}
            className={getInputClass("discountPrice")}
            min={0}
            step="0.01"
            placeholder="Enter discounted price"
          />
        </div>

        {/* Count in Stock */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Count in Stock</label>
          <input
            type="number"
            name="countInStock"
            value={productData.countInStock}
            onChange={handleChange}
            className={getInputClass("countInStock")}
            min={0}
            step={1}
            required
          />
        </div>

        {/* SKU */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">SKU</label>
          <input
            type="text"
            name="sku"
            value={productData.sku}
            onChange={handleChange}
            className={getInputClass("sku")}
            required
          />
        </div>

        {/* Gender */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Gender</label>
          <select
            name="gender"
            value={productData.gender}
            onChange={handleChange}
            className={`${getInputClass("gender")} cursor-pointer`}
            required
          >
            <option value="">Select Gender</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
          </select>
        </div>

        {/* Category */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Category</label>
          <select
            name="category"
            value={productData.category}
            onChange={handleChange}
            className={`${getInputClass("category")} cursor-pointer`}
            required
          >
            <option value="">Select Category</option>
            <option value="Top Wear">Top Wear</option>
            <option value="Bottom Wear">Bottom Wear</option>
          </select>
        </div>

        {/* Brand */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Brand</label>
          <input
            type="text"
            name="brand"
            value={productData.brand}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-md p-2"
          />
        </div>

        {/* Material */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Material</label>
          <input
            type="text"
            name="material"
            value={productData.material}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-md p-2"
          />
        </div>

        {/* Collections */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Collections</label>
          <input
            type="text"
            name="collections"
            value={productData.collections}
            onChange={handleChange}
            className={getInputClass("collections")}
            required
          />
        </div>

        {/* Sizes */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">
            Sizes (comma-separated)
          </label>
          <input
            type="text"
            name="sizes"
            value={sizesInput}
            onChange={(e) => setSizesInput(e.target.value)}
            placeholder="S, M, L, XL"
            className={getInputClass("sizes")}
          />
        </div>

        {/* Colors */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">
            Colors (comma-separated)
          </label>
          <input
            type="text"
            name="colors"
            value={colorsInput}
            onChange={(e) => setColorsInput(e.target.value)}
            placeholder="Black, White, Blue"
            className={getInputClass("colors")}
          />
        </div>

        {/* Image Upload */}
        <div className="mb-6">
          <label className="block font-semibold mb-2">Upload Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            disabled={uploading}
          />
          {uploading && <p>Uploading image...</p>}
          <div className="flex flex-wrap gap-4 mt-4">
            {productData.images.map((image, index) => (
              <div key={index} className="relative">
                <img
                  src={image.url}
                  alt={image.altText || "Product Image"}
                  className="w-20 h-20 object-cover rounded-md shadow-md"
                />

                <button
                  type="button"
                  onClick={() => handleRemoveImage(index)}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Product Visibility */}
        <div className="mb-6 space-y-4">
          <h3 className="font-semibold">Product Visibility</h3>

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="isFeatured"
                checked={productData.isFeatured ?? false}
                onChange={handleChange}
                className="w-4 h-4 accent-black cursor-pointer"
              />
              <span>Featured Product</span>
            </label>
            <p className="text-sm text-gray-500 ml-7 mt-1">
              Mark this product for featured sections.
            </p>
          </div>

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="isPublished"
                checked={productData.isPublished ?? false}
                onChange={handleChange}
                className="w-4 h-4 accent-black cursor-pointer"
              />
              <span>Published Product</span>
            </label>
            <p className="text-sm text-gray-500 ml-7 mt-1">
              Make this product available on the storefront.
            </p>
          </div>
        </div>

        {/* Button */}
        <button
          type="submit"
          disabled={uploading}
          className="w-full bg-green-500 text-white py-2 rounded-md hover:bg-green-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? "Uploading Image..." : "Update Product"}
        </button>
      </form>
    </div>
  );
};

export default EditProductPage;
