import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { HiOutlineEye } from "react-icons/hi2";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../../utils/productImage";

const ProductForm = ({ initialProduct = null, onSubmit, isEdit = false }) => {
  const navigate = useNavigate();

  const submissionLock = useRef(false);
  const uploadLock = useRef(false);

  const [productData, setProductData] = useState({
    name: initialProduct?.name ?? "",
    description: initialProduct?.description ?? "",
    price: initialProduct?.price ?? "",
    discountPrice: initialProduct?.discountPrice ?? "",
    countInStock: initialProduct?.countInStock ?? "",
    sku: initialProduct?.sku ?? "",
    category: initialProduct?.category ?? "",
    brand: initialProduct?.brand ?? "",
    collections: initialProduct?.collections ?? "",
    material: initialProduct?.material ?? "",
    gender: initialProduct?.gender ?? "",
    images: initialProduct?.images ?? [],
    isFeatured: initialProduct?.isFeatured ?? false,
    isPublished: initialProduct?.isPublished ?? false,
  });

  const [sizesInput, setSizesInput] = useState(
    initialProduct?.sizes?.join(", ") ?? "",
  );

  const [colorsInput, setColorsInput] = useState(
    initialProduct?.colors?.join(", ") ?? "",
  );
  const [inventoryMode, setInventoryMode] = useState(
    isEdit && initialProduct?.inventoryMode !== "variant"
      ? "legacy"
      : "variant",
  );
  const [savedInventoryMode, setSavedInventoryMode] = useState(
    initialProduct?.inventoryMode ?? "legacy",
  );
  const [variantStocks, setVariantStocks] = useState(() =>
    Object.fromEntries(
      (initialProduct?.variants ?? []).map((v) => [
        JSON.stringify([v.size, v.color]),
        String(v.stock),
      ]),
    ),
  );
  const [uploading, setUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const clearError = (field) => {
    toast.dismiss(`validation-${field}`);

    setErrors((prevErrors) => {
      const updatedErrors = { ...prevErrors };
      delete updatedErrors[field];
      return updatedErrors;
    });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setProductData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));

    clearError(name);

    if (name === "price") {
      clearError("discountPrice");
    }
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

  const variantRows = parseCommaSeparated(sizesInput).flatMap((size) =>
    parseCommaSeparated(colorsInput).map((color) => ({
      size,
      color,
      key: JSON.stringify([size, color]),
    })),
  );
  const variants = variantRows.map(({ size, color, key }) => ({
    size,
    color,
    stock: Number(variantStocks[key] ?? "0"),
  }));
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const convertingLegacy =
    isEdit && savedInventoryMode !== "variant" && inventoryMode === "variant";

  const convertingVariant =
    isEdit && savedInventoryMode === "variant" && inventoryMode === "legacy";

  const [savedStock, setSavedStock] = useState(
    initialProduct?.countInStock ?? 0,
  );

  const handleInventoryModeChange = (mode) => {
    if (mode === inventoryMode) return;

    if (mode === "legacy" && !(isEdit && savedInventoryMode === "legacy")) {
      setProductData((prev) => ({
        ...prev,
        countInStock:
          isEdit && savedInventoryMode === "variant" ? savedStock : totalStock,
      }));
    }

    setInventoryMode(mode);
    clearError("countInStock");
    clearError("variants");
  };

  const validateForm = () => {
    const newErrors = {};

    if (!productData.name.trim()) {
      newErrors.name = "Product name is required.";
    }

    if (!productData.description.trim()) {
      newErrors.description = "Description is required.";
    }

    if (
      productData.price === "" ||
      !Number.isFinite(Number(productData.price)) ||
      Number(productData.price) < 0
    ) {
      newErrors.price = "Please enter a valid price.";
    }

    if (
      productData.discountPrice !== "" &&
      (!Number.isFinite(Number(productData.discountPrice)) ||
        Number(productData.discountPrice) <= 0 ||
        Number(productData.discountPrice) >= Number(productData.price))
    ) {
      newErrors.discountPrice =
        "Discount price must be greater than zero and less than the original price.";
    }

    if (
      inventoryMode === "legacy" &&
      (productData.countInStock === "" ||
        !Number.isSafeInteger(Number(productData.countInStock)) ||
        Number(productData.countInStock) < 0)
    ) {
      newErrors.countInStock = "Please enter a valid stock quantity.";
    }

    if (inventoryMode === "variant") {
      if (
        !variants.length ||
        variantRows.some(
          ({ key }) =>
            variantStocks[key] === "" ||
            !Number.isSafeInteger(Number(variantStocks[key] ?? "0")) ||
            Number(variantStocks[key] ?? "0") < 0,
        ) ||
        !Number.isSafeInteger(totalStock)
      ) {
        newErrors.variants =
          "Enter a valid non-negative whole number for every variant.";
      } else if (
        Object.entries(variantStocks).some(
          ([key, value]) =>
            Number(value) > 0 && !variantRows.some((row) => row.key === key),
        )
      ) {
        newErrors.variants =
          "Restore removed sizes or colors and set their stock to zero before removing them.";
      } else if (convertingLegacy && totalStock !== Number(savedStock)) {
        newErrors.variants =
          "Allocate exactly the existing legacy stock before converting.";
      }
    }

    if (!productData.sku.trim()) {
      newErrors.sku = "SKU is required.";
    }

    if (!["Men", "Women", "Unisex"].includes(productData.gender)) {
      newErrors.gender = "Please select a valid gender.";
    }

    if (!["Top Wear", "Bottom Wear"].includes(productData.category)) {
      newErrors.category = "Please select a valid category.";
    }

    if (!productData.collections.trim()) {
      newErrors.collections = "Collection is required.";
    }

    if (parseCommaSeparated(sizesInput).length === 0) {
      newErrors.sizes = "Please add at least one size.";
    }

    if (parseCommaSeparated(colorsInput).length === 0) {
      newErrors.colors = "Please add at least one color.";
    }

    if (productData.images.length === 0) {
      newErrors.images = "Please add at least one product image.";
    }

    return newErrors;
  };

  const getInputClass = (field) => {
    return `w-full border rounded-md p-2.5 outline-none transition ${
      errors[field]
        ? "border-red-500 ring-1 ring-red-500 focus:ring-2 focus:ring-red-500"
        : "border-gray-300 focus:ring-1 focus:ring-black"
    }`;
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";

    if (files.length === 0 || uploadLock.current || submissionLock.current) {
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (files.some((file) => !allowedTypes.includes(file.type))) {
      toast.error("Only JPG, PNG and WebP images are allowed.", {
        duration: 2500,
      });
      return;
    }

    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      toast.error("Each image must not exceed 5 MB.", {
        duration: 2500,
      });
      return;
    }

    uploadLock.current = true;
    setUploading(true);

    let successfulUploads = 0;
    let failedUploads = 0;

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("image", file);

        try {
          const { data } = await axios.post(
            `${import.meta.env.VITE_BACKEND_URL}/api/upload`,
            formData,
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("userToken")}`,
              },
            },
          );

          if (typeof data.imageUrl !== "string" || !data.imageUrl.trim()) {
            throw new Error("Invalid image upload response.");
          }

          setProductData((prevData) => ({
            ...prevData,
            images: [
              ...prevData.images,
              {
                url: data.imageUrl,
                altText: "",
              },
            ],
          }));

          successfulUploads++;
        } catch {
          failedUploads++;
        }
      }

      if (successfulUploads > 0) {
        clearError("images");

        toast.success(`${successfulUploads} image(s) uploaded successfully.`, {
          duration: 2000,
        });
      }

      if (failedUploads > 0) {
        toast.error(`${failedUploads} image(s) failed to upload.`, {
          duration: 3000,
        });
      }
    } finally {
      uploadLock.current = false;
      setUploading(false);
    }
  };

  const handleRemoveImage = (index) => {
    setProductData((prevData) => ({
      ...prevData,
      images: prevData.images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submissionLock.current || uploadLock.current) return;

    const newErrors = validateForm();

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const [field, message] = Object.entries(newErrors)[0];

      toast.error(message, {
        id: `validation-${field}`,
        duration: 2500,
      });

      return;
    }

    const newProductData = {
      ...productData,
      name: productData.name.trim(),
      description: productData.description.trim(),
      sku: productData.sku.trim(),
      brand: productData.brand.trim(),
      material: productData.material.trim(),
      collections: productData.collections.trim(),
      price: Number(productData.price),
      discountPrice:
        productData.discountPrice === ""
          ? null
          : Number(productData.discountPrice),
      inventoryMode,
      variants: inventoryMode === "variant" ? variants : [],
      countInStock:
        inventoryMode === "variant"
          ? totalStock
          : Number(productData.countInStock),
      sizes: parseCommaSeparated(sizesInput),
      colors: parseCommaSeparated(colorsInput),
    };

    submissionLock.current = true;
    setIsSubmitting(true);

    try {
      const savedProduct = await onSubmit(newProductData);
      setSavedInventoryMode(savedProduct?.inventoryMode ?? inventoryMode);
      if (inventoryMode === "legacy") setVariantStocks({});
      if (savedProduct?.countInStock !== undefined) {
        setSavedStock(savedProduct.countInStock);
      }
      if (savedProduct?.countInStock !== undefined) {
        setProductData((prev) => ({
          ...prev,
          countInStock: savedProduct.countInStock,
        }));
      }

      toast.success(
        isEdit
          ? "Product updated successfully."
          : "Product created successfully.",
        { duration: 2500 },
      );

      if (!isEdit) {
        navigate("/admin/products", { replace: true });
      }
    } catch (error) {
      if (error?.code === "DUPLICATE_SKU") {
        setErrors((prevErrors) => ({
          ...prevErrors,
          sku: error.message || "SKU already exists.",
        }));
      }

      toast.error(
        error?.message ||
          (isEdit ? "Failed to update product." : "Failed to create product."),
        {
          duration: 4000,
        },
      );
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 shadow-sm rounded-md border border-gray-300">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">
          {isEdit ? "Edit Product" : "Add Product"}
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/products"
            className="inline-flex items-center justify-center border border-black text-black w-34 sm:w-40 h-10 rounded text-xs sm:text-sm font-medium hover:ring hover:ring-black transition-all duration-300"
          >
            &larr; Back to Products
          </Link>

          {isEdit &&
            initialProduct?._id &&
            (initialProduct.isPublished && !isSubmitting && !uploading ? (
              <Link
                to={`/product/${initialProduct._id}`}
                title="View Product"
                aria-label="View Product"
                className="inline-flex items-center justify-center gap-2 border border-black text-black w-34 sm:w-40 h-10 rounded text-xs sm:text-sm font-medium hover:ring hover:ring-black focus-visible:ring focus-visible:ring-black transition-all duration-300"
              >
                <HiOutlineEye className="w-5 h-5 shrink-0" />
                <span>View Product</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-label="View Product"
                title={
                  !initialProduct.isPublished
                    ? "Publish this product before viewing it."
                    : "Please wait until the current operation finishes."
                }
                className="inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-400 w-34 sm:w-40 h-10 rounded text-xs sm:text-sm font-medium cursor-not-allowed"
              >
                <HiOutlineEye className="w-5 h-5 shrink-0" />
                <span>View Product</span>
              </button>
            ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={isSubmitting} className="min-w-0">
          {/* Product Name */}
          <div className="mb-6">
            <label htmlFor="name" className="block font-semibold mb-2">
              Product Name *
            </label>

            <input
              id="name"
              type="text"
              name="name"
              value={productData.name}
              onChange={handleChange}
              className={getInputClass("name")}
              placeholder="Enter product name"
              aria-invalid={!!errors.name}
              required
            />
          </div>

          {/* Description */}
          <div className="mb-6">
            <label htmlFor="description" className="block font-semibold mb-2">
              Description *
            </label>

            <textarea
              id="description"
              name="description"
              value={productData.description}
              onChange={handleChange}
              className={getInputClass("description")}
              placeholder="Enter product description"
              aria-invalid={!!errors.description}
              rows={4}
              required
            />
          </div>

          {/* Product Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
            {/* Price */}
            <div>
              <label htmlFor="price" className="block font-semibold mb-2">
                Price (Rs.) *
              </label>

              <input
                id="price"
                type="number"
                name="price"
                value={productData.price}
                onChange={handleChange}
                className={getInputClass("price")}
                aria-invalid={!!errors.price}
                placeholder="0.00"
                min={0}
                step="0.01"
                required
              />
            </div>

            {/* Discount Price */}
            <div>
              <label
                htmlFor="discountPrice"
                className="block font-semibold mb-2"
              >
                Discount Price (Optional)
              </label>

              <input
                id="discountPrice"
                type="number"
                name="discountPrice"
                value={productData.discountPrice}
                onChange={handleChange}
                className={getInputClass("discountPrice")}
                aria-invalid={!!errors.discountPrice}
                placeholder="Enter discounted price"
                min={0}
                step="0.01"
              />
            </div>

            {/* Stock */}
            {inventoryMode === "legacy" ? (
              <div>
                <label
                  htmlFor="countInStock"
                  className="block font-semibold mb-2"
                >
                  Count in Stock *
                </label>

                <input
                  id="countInStock"
                  type="number"
                  name="countInStock"
                  readOnly={convertingVariant}
                  value={productData.countInStock}
                  onChange={handleChange}
                  className={getInputClass("countInStock")}
                  aria-invalid={!!errors.countInStock}
                  placeholder="Enter stock quantity"
                  min={0}
                  step={1}
                  required
                />
              </div>
            ) : (
              <div>
                <label className="block font-semibold mb-2">
                  Total stock (automatic)
                </label>
                <div className="border border-gray-200 rounded-md p-2.5 bg-gray-50">
                  {totalStock}
                </div>
              </div>
            )}

            {/* SKU */}
            <div>
              <label htmlFor="sku" className="block font-semibold mb-2">
                SKU *
              </label>

              <input
                id="sku"
                type="text"
                name="sku"
                value={productData.sku}
                onChange={handleChange}
                className={getInputClass("sku")}
                aria-invalid={!!errors.sku}
                placeholder="e.g. RW-001"
                required
              />
            </div>

            {/* Gender */}
            <div>
              <label htmlFor="gender" className="block font-semibold mb-2">
                Gender *
              </label>

              <select
                id="gender"
                name="gender"
                value={productData.gender}
                onChange={handleChange}
                className={`${getInputClass("gender")} cursor-pointer`}
                aria-invalid={!!errors.gender}
                required
              >
                <option value="">Select Gender</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Unisex">Unisex</option>
              </select>
            </div>

            {/* Category */}
            <div>
              <label htmlFor="category" className="block font-semibold mb-2">
                Category *
              </label>

              <select
                id="category"
                name="category"
                value={productData.category}
                onChange={handleChange}
                className={`${getInputClass("category")} cursor-pointer`}
                aria-invalid={!!errors.category}
                required
              >
                <option value="">Select Category</option>
                <option value="Top Wear">Top Wear</option>
                <option value="Bottom Wear">Bottom Wear</option>
              </select>
            </div>

            {/* Brand */}
            <div>
              <label htmlFor="brand" className="block font-semibold mb-2">
                Brand
              </label>

              <input
                id="brand"
                type="text"
                name="brand"
                value={productData.brand}
                onChange={handleChange}
                className={getInputClass("brand")}
                placeholder="Enter brand name"
              />
            </div>

            {/* Material */}
            <div>
              <label htmlFor="material" className="block font-semibold mb-2">
                Material
              </label>

              <input
                id="material"
                type="text"
                name="material"
                value={productData.material}
                onChange={handleChange}
                className={getInputClass("material")}
                placeholder="e.g. Cotton"
              />
            </div>
          </div>

          {/* Collections */}
          <div className="mb-6">
            <label htmlFor="collections" className="block font-semibold mb-2">
              Collections *
            </label>

            <input
              id="collections"
              type="text"
              name="collections"
              value={productData.collections}
              onChange={handleChange}
              className={getInputClass("collections")}
              aria-invalid={!!errors.collections}
              placeholder="Enter collection name"
              required
            />
          </div>

          {/* Product Variants */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
            <div>
              <label htmlFor="sizes" className="block font-semibold mb-2">
                Sizes *
              </label>

              <input
                id="sizes"
                type="text"
                name="sizes"
                value={sizesInput}
                onChange={(e) => {
                  setSizesInput(e.target.value);
                  clearError("sizes");
                }}
                className={getInputClass("sizes")}
                aria-invalid={!!errors.sizes}
                placeholder="S, M, L, XL"
                required
              />

              <p className="text-xs text-gray-500 mt-1">
                Separate each size with a comma.
              </p>
            </div>

            <div>
              <label htmlFor="colors" className="block font-semibold mb-2">
                Colors *
              </label>

              <input
                id="colors"
                type="text"
                name="colors"
                value={colorsInput}
                onChange={(e) => {
                  setColorsInput(e.target.value);
                  clearError("colors");
                }}
                className={getInputClass("colors")}
                aria-invalid={!!errors.colors}
                placeholder="Black, White, Blue"
                required
              />

              <p className="text-xs text-gray-500 mt-1">
                Separate each color with a comma.
              </p>
            </div>
          </div>

          {/* Variant Inventory */}
          <section className="mb-6 border border-gray-300 rounded-lg p-4 space-y-4">
            <h3 className="text-lg font-semibold">Inventory Management</h3>
            <div className="flex flex-wrap gap-4">
              {[
                ["variant", "Variant Inventory"],
                ["legacy", "Legacy Inventory"],
              ].map(([mode, label]) => (
                <label
                  key={mode}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="inventoryMode"
                    value={mode}
                    checked={inventoryMode === mode}
                    onChange={() => handleInventoryModeChange(mode)}
                    className="accent-black cursor-pointer"
                  />
                  {label}
                </label>
              ))}
            </div>
            {inventoryMode === "legacy" ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  Legacy inventory: {productData.countInStock} units shared
                  across all sizes and colors.
                </p>
                {convertingVariant && (
                  <p className="text-sm text-gray-600">
                    The saved total stock will be preserved. Save the conversion
                    first, then edit the shared stock if needed. Individual
                    variant quantities will be removed when you save.
                  </p>
                )}
              </div>
            ) : (
              <>
                {convertingLegacy && (
                  <p className="text-sm">
                    Allocate all {savedStock} existing units. Remaining:{" "}
                    {Number(savedStock) - totalStock}.
                  </p>
                )}
                <p className="text-sm text-gray-600">
                  Enter stock for each size and color. New combinations start at
                  zero. Set stock to zero before removing a size or color.
                </p>
                {!variantRows.length ? (
                  <p className="text-sm text-gray-500">
                    Enter sizes and colors above to generate combinations.
                  </p>
                ) : (
                  <div className="max-w-full overflow-x-auto">
                    <table className="w-full text-sm text-left whitespace-nowrap">
                      <thead className="bg-gray-100">
                        <tr>
                          <th scope="col" className="p-3">
                            Size
                          </th>
                          {parseCommaSeparated(colorsInput).map((color) => (
                            <th
                              key={color}
                              scope="col"
                              className="p-3 text-center"
                            >
                              {color}
                            </th>
                          ))}
                          <th scope="col" className="p-3 text-right">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {parseCommaSeparated(sizesInput).map((size) => (
                          <tr key={size} className="border-b border-gray-200">
                            <th scope="row" className="p-3 font-medium">
                              {size}
                            </th>
                            {parseCommaSeparated(colorsInput).map((color) => {
                              const key = JSON.stringify([size, color]);
                              return (
                                <td key={key} className="p-2 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    aria-label={`Stock for ${size} / ${color}`}
                                    className="w-24 border border-gray-300 rounded p-2 text-center"
                                    value={variantStocks[key] ?? "0"}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      setVariantStocks((prev) => ({
                                        ...prev,
                                        [key]: value,
                                      }));
                                      clearError("variants");
                                    }}
                                  />
                                </td>
                              );
                            })}
                            <td className="p-3 text-right font-medium">
                              {variants
                                .filter((v) => v.size === size)
                                .reduce((sum, v) => sum + v.stock, 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-100 font-semibold">
                        <tr>
                          <th scope="row" className="p-3">
                            Total
                          </th>
                          {parseCommaSeparated(colorsInput).map((color) => (
                            <td key={color} className="p-3 text-center">
                              {variants
                                .filter((v) => v.color === color)
                                .reduce((sum, v) => sum + v.stock, 0)}
                            </td>
                          ))}
                          <td className="p-3 text-right">{totalStock}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
                <p className="font-semibold">Total stock: {totalStock}</p>
                {errors.variants && (
                  <p role="alert" className="text-sm text-red-600">
                    {errors.variants}
                  </p>
                )}
              </>
            )}
          </section>

          {/* Image Upload */}
          <div className="mb-6">
            <label htmlFor="images" className="block font-semibold mb-2">
              Product Images *
            </label>

            <div
              className={`border border-dashed rounded-lg p-4 ${
                errors.images
                  ? "border-red-500 ring-1 ring-red-500"
                  : "border-gray-300"
              }`}
            >
              <input
                id="images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImageUpload}
                disabled={uploading}
                aria-invalid={!!errors.images}
                className="block w-full text-sm text-gray-600 file:mr-4 file:px-4 file:py-2 file:border-0 file:rounded-md file:bg-gray-100 file:text-gray-700 file:font-medium cursor-pointer file:cursor-pointer enabled:hover:file:bg-gray-200 disabled:cursor-not-allowed disabled:file:cursor-not-allowed disabled:opacity-50"
              />

              <p className="text-xs text-gray-500 mt-2">
                Upload JPG, PNG or WebP images. Maximum 5 MB per image. You can
                select multiple images at once.
              </p>

              {uploading && (
                <p className="text-sm text-gray-600 mt-3">
                  Uploading images...
                </p>
              )}

              <div className="flex flex-wrap gap-4 mt-4">
                {productData.images.map((image, index) => (
                  <div key={`${image.url}-${index}`} className="relative">
                    <img
                      src={image.url || PRODUCT_PLACEHOLDER}
                      alt={image.altText || `Product image ${index + 1}`}
                      className="w-24 h-28 object-cover rounded-md border border-gray-200"
                      onError={handleProductImageError}
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      aria-label={`Remove image ${index + 1}`}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Product Visibility */}
          <div className="mb-6 space-y-4 border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold">Product Visibility</h3>

            <div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="isFeatured"
                  checked={productData.isFeatured}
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
                  checked={productData.isPublished}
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

          {/* Submit Button */}
          <button
            type="submit"
            disabled={uploading || isSubmitting}
            className="w-full bg-green-500 text-white py-3 rounded-md hover:bg-green-600 transition-colors font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting
              ? isEdit
                ? "Updating Product..."
                : "Creating Product..."
              : uploading
                ? "Uploading Images..."
                : isEdit
                  ? "Update Product"
                  : "Create Product"}
          </button>
        </fieldset>
      </form>
    </div>
  );
};

export default ProductForm;
