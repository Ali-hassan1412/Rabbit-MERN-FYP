import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createCheckout,
  finalizeCheckout,
} from "../../redux/slices/checkoutSlice";

import { reconcileCart } from "../../redux/slices/cartSlice";
import { toast } from "sonner";
import {
  PRODUCT_PLACEHOLDER,
  handleProductImageError,
} from "../../utils/productImage";

const Checkout = () => {
  const { user } = useSelector((state) => state.auth);

  return <CheckoutForm key={user?._id || "guest"} />;
};

const CheckoutForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { cart, loading, recovering, activeReconcileRequestId } = useSelector(
    (state) => state.cart,
  );

  const { user, guestId } = useSelector((state) => state.auth);

  const { loading: creatingCheckout, finalizing } = useSelector(
    (state) => state.checkout,
  );

  const submissionLock = useRef(false);

  const getOriginalPrice = (product) => {
    return Number.isFinite(product.originalPrice) &&
      product.originalPrice > product.price
      ? product.originalPrice
      : product.price;
  };

  const totalSavings = Number(
    (cart?.products || [])
      .reduce(
        (total, product) =>
          total +
          (getOriginalPrice(product) - product.price) * product.quantity,
        0,
      )
      .toFixed(2),
  );

  const totalItems = (cart?.products || []).reduce(
    (total, product) => total + product.quantity,
    0,
  );

  const payableTotal = cart?.totalPrice ?? 0;

  const originalSubtotal = Number((payableTotal + totalSavings).toFixed(2));

  const [isSubmitting, setIsSubmitting] = useState(false);

  const isCheckoutBusy =
    isSubmitting ||
    creatingCheckout ||
    finalizing ||
    loading ||
    recovering ||
    !!activeReconcileRequestId;

  const pendingCheckoutKey = user?._id ? `pendingCheckout:${user._id}` : null;

  const [checkoutID, setCheckoutID] = useState(() =>
    pendingCheckoutKey ? localStorage.getItem(pendingCheckoutKey) : null,
  );
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [errors, setErrors] = useState({});
  const [shippingAddress, setShippingAddress] = useState({
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    postalCode: "",
    country: "",
    phone: "",
  });

  const validateShippingAddress = () => {
    const newErrors = {};

    const fields = {
      firstName: "First name",
      lastName: "Last name",
      address: "Address",
      city: "City",
      postalCode: "Postal code",
      country: "Country",
      phone: "Phone number",
    };

    Object.entries(fields).forEach(([field, label]) => {
      if (!shippingAddress[field].trim()) {
        newErrors[field] = `${label} is required.`;
      }
    });

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error(Object.values(newErrors)[0], {
        duration: 2500,
      });

      return false;
    }

    return true;
  };

  const handleShippingChange = (field, value) => {
    setShippingAddress((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  const getInputClass = (field) =>
    `w-full min-w-0 px-3 py-3 border rounded-md text-base focus:outline-none disabled:bg-gray-100 ${
      errors[field]
        ? "border-red-500 focus:border-red-500"
        : "border-gray-300 focus:border-black"
    }`;

  // Ensure cart is loaded before proceeding
  useEffect(() => {
    if (!isCheckoutBusy && !checkoutID && !cart?.products?.length) {
      navigate("/");
    }
  }, [cart, navigate, isCheckoutBusy, checkoutID]);

  const handleCreateCheckout = async (e) => {
    e.preventDefault();

    if (submissionLock.current || isCheckoutBusy) return;

    if (!user) {
      navigate("/login?redirect=checkout");
      return;
    }

    if (!checkoutID && !validateShippingAddress()) return;
    submissionLock.current = true;
    setIsSubmitting(true);

    const token = localStorage.getItem("userToken");

    const isSameSession = () => localStorage.getItem("userToken") === token;

    let currentCheckoutId = checkoutID;

    try {
      // Create a checkout only if no pending checkout exists
      if (!currentCheckoutId) {
        const result = await dispatch(reconcileCart({ guestId })).unwrap();

        if (!isSameSession()) return;

        // Allow customer to review adjusted cart
        if (result.adjustments.length > 0) return;

        if (!result.cart?.products?.length) {
          toast.error("Your cart is empty.", {
            duration: 2500,
          });
          return;
        }

        const checkout = await dispatch(
          createCheckout({
            checkoutItems: result.cart.products,
            shippingAddress,
            paymentMethod,
          }),
        ).unwrap();

        if (!isSameSession()) return;

        if (!checkout?._id) {
          throw new Error("Failed to create checkout.");
        }

        currentCheckoutId = checkout._id;

        // Persist checkout ID for safe finalization retries
        localStorage.setItem(pendingCheckoutKey, currentCheckoutId);

        setCheckoutID(currentCheckoutId);
      }

      // Finalize the existing checkout
      const order = await dispatch(
        finalizeCheckout(currentCheckoutId),
      ).unwrap();

      if (!isSameSession()) return;

      if (!order?._id) {
        throw new Error("Unable to confirm your order.");
      }

      localStorage.removeItem(pendingCheckoutKey);

      toast.success("Order placed successfully!", {
        duration: 3000,
        id: `order-success-${order._id}`,
      });

      navigate("/order-confirmation", {
        replace: true,
        state: { orderId: order._id },
      });

      dispatch(reconcileCart({ guestId }));
    } catch (error) {
      if (!isSameSession()) return;

      if (error?.name === "ConditionError") return;

      const availabilityErrors = [
        "PRODUCT_UNAVAILABLE",
        "INVALID_VARIANT",
        "INSUFFICIENT_STOCK",
      ];

      const invalidCheckoutErrors = [
        ...availabilityErrors,
        "CART_CHANGED",
        "PRICE_CHANGED",
        "INVALID_CHECKOUT_ID",
        "CHECKOUT_NOT_FOUND",
        "INVALID_QUANTITY",
        "INVALID_PRODUCT_ID",
        "EMPTY_CHECKOUT",
        "INVALID_PAYMENT_METHOD",
      ];

      if (invalidCheckoutErrors.includes(error?.code)) {
        localStorage.removeItem(pendingCheckoutKey);
        setCheckoutID(null);
      }

      if (
        availabilityErrors.includes(error?.code) ||
        error?.code === "CART_CHANGED" ||
        error?.code === "PRICE_CHANGED"
      ) {
        try {
          const result = await dispatch(reconcileCart({ guestId })).unwrap();

          if (!isSameSession()) return;

          if (result.adjustments.length > 0) return;
        } catch {
          // Preserve cart if reconciliation fails
        }
      }

      if (!isSameSession()) return;

      toast.error(
        typeof error === "string"
          ? error
          : error?.message || "Unable to place your order.",
        {
          duration: 2500,
        },
      );
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  if (!cart?.products?.length && !checkoutID) {
    return <p>{isCheckoutBusy ? "Loading cart..." : "Your cart is empty"}</p>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 max-w-7xl mx-auto py-4 sm:py-6 lg:py-10 px-3 sm:px-4 lg:px-6 tracking-normal">
      {/* Left Section  */}
      <div className="bg-white rounded-lg min-w-0 p-3 sm:p-4 lg:p-6">
        <h2 className="text-xl sm:text-2xl uppercase font-semibold mb-4 sm:mb-6">
          Checkout
        </h2>
        <form onSubmit={handleCreateCheckout} noValidate>
          <fieldset disabled={isCheckoutBusy || !!checkoutID}>
            <h3 className="text-lg mb-4">Contact Details</h3>
            <div className="mb-4">
              <label className="block text-gray-700">Email</label>
              <input
                type="email"
                value={user ? user.email : ""}
                className="w-full min-w-0 px-3 py-3 border border-gray-300 rounded-md text-base focus:outline-none focus:border-black disabled:bg-gray-100"
                disabled
              />
            </div>
            <h3 className="text-lg mb-4">Delivery </h3>

            {/* First & Last name */}
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-gray-700">First Name</label>
                <input
                  type="text"
                  value={shippingAddress.firstName}
                  onChange={(e) =>
                    handleShippingChange("firstName", e.target.value)
                  }
                  className={getInputClass("firstName")}
                  aria-invalid={!!errors.firstName}
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700">Last Name</label>
                <input
                  type="text"
                  value={shippingAddress.lastName}
                  onChange={(e) =>
                    handleShippingChange("lastName", e.target.value)
                  }
                  className={getInputClass("lastName")}
                  aria-invalid={!!errors.lastName}
                  required
                />
              </div>
            </div>

            {/* Address */}
            <div className="mb-4 ">
              <label className="block text-gray-700">Address</label>
              <input
                type="text"
                value={shippingAddress.address}
                onChange={(e) =>
                  handleShippingChange("address", e.target.value)
                }
                className={getInputClass("address")}
                aria-invalid={!!errors.address}
                required
              />
            </div>

            {/* City & Postal Code */}
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-gray-700">City</label>
                <input
                  type="text"
                  value={shippingAddress.city}
                  onChange={(e) => handleShippingChange("city", e.target.value)}
                  className={getInputClass("city")}
                  aria-invalid={!!errors.city}
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700">Postal Code</label>
                <input
                  type="text"
                  value={shippingAddress.postalCode}
                  onChange={(e) =>
                    handleShippingChange("postalCode", e.target.value)
                  }
                  className={getInputClass("postalCode")}
                  aria-invalid={!!errors.postalCode}
                  required
                />
              </div>
            </div>

            {/* Country & Phone number  */}
            <div className="mb-4 ">
              <label className="block text-gray-700">Country</label>
              <input
                type="text"
                value={shippingAddress.country}
                onChange={(e) =>
                  handleShippingChange("country", e.target.value)
                }
                className={getInputClass("country")}
                aria-invalid={!!errors.country}
                required
              />
            </div>
            <div className="mb-4 ">
              <label className="block text-gray-700">Phone</label>
              <input
                type="tel"
                value={shippingAddress.phone}
                onChange={(e) => handleShippingChange("phone", e.target.value)}
                className={getInputClass("phone")}
                aria-invalid={!!errors.phone}
                required
              />
            </div>

            <div className="mb-6">
              <h3 className="text-lg mb-3">Payment Method</h3>

              <div className="space-y-3">
                <label
                  className={`flex items-center gap-3 border p-3 rounded cursor-pointer transition-all duration-300 ${
                    paymentMethod === "COD" ? "ring-1 ring-black" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === "COD"}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <span>Cash on Delivery (COD)</span>
                </label>

                {/* <label
                className={`flex items-center gap-3 border p-3 rounded cursor-pointer transition-all duration-300 ${
                  paymentMethod === "PayPal" ? "ring-1 ring-black" : ""
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="PayPal"
                  checked={paymentMethod === "PayPal"}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                <span>PayPal</span>
              </label> */}
                <label className="flex items-center gap-3 border border-gray-200 p-3 rounded bg-gray-100 cursor-not-allowed">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="PayPal"
                    disabled
                  />

                  <span className="text-gray-400">PayPal</span>

                  <span className="ml-auto text-xs text-gray-500">
                    Coming Soon
                  </span>
                </label>
              </div>
            </div>
          </fieldset>
          <div className="mt-6">
            <button
              type="submit"
              disabled={isCheckoutBusy}
              className="w-full bg-black text-white py-3.5 rounded-lg font-semibold text-sm sm:text-base cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed enabled:hover:bg-gray-900 transition-colors"
            >
              {isSubmitting
                ? "Processing your order..."
                : checkoutID
                  ? "Retry Order Confirmation"
                  : "Place an Order"}
            </button>

            {checkoutID && !isSubmitting && (
              <p className="text-sm text-gray-500 mt-3">
                Your order confirmation is pending. Your previous checkout has
                been saved. Retry to confirm the same order without creating a
                duplicate.
              </p>
            )}
          </div>
        </form>
      </div>

      {/* Right Section */}
      <div className="bg-gray-50 min-w-0 p-3 sm:p-4 lg:p-6 rounded-lg border border-gray-200">
        <h3 className="text-lg mb-4">Order Summary</h3>

        <div className="border-t border-gray-300 py-4 mb-4">
          {(cart?.products || []).map((product) => (
            <div
              key={`${product.productId}-${product.size}-${product.color}`}
              className="flex items-start sm:items-center justify-between gap-2 sm:gap-3 py-4 border-b border-gray-200"
            >
              <div className="flex flex-1 items-start sm:items-center gap-2 sm:gap-4 min-w-0">
                <Link
                  to={`/product/${product.productId}`}
                  className="relative shrink-0"
                >
                  <img
                    src={product.image || PRODUCT_PLACEHOLDER}
                    alt={product.name}
                    className="w-14 h-20 sm:w-20 sm:h-24 object-cover rounded-md border border-gray-200"
                    onError={handleProductImageError}
                  />

                  <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 flex items-center justify-center bg-gray-600 text-white text-sm font-medium rounded-full">
                    {product.quantity}
                  </span>
                </Link>

                <div className="min-w-0">
                  <Link
                    to={`/product/${product.productId}`}
                    className="hover:underline"
                  >
                    <h3 className="text-sm sm:text-lg font-semibold tracking-normal leading-snug wrap-break-words">
                      {product.name}
                    </h3>
                  </Link>

                  <p className="text-xs sm:text-sm text-gray-600 mt-1 wrap-break-words">
                    {product.size} / {product.color}
                  </p>

                  <p className="text-xs sm:text-sm text-gray-600 mt-1 wrap-break-words">
                    Rs. {product.price.toFixed(2)} / unit
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                {getOriginalPrice(product) > product.price && (
                  <p className="text-sm text-gray-500 line-through">
                    Rs.{" "}
                    {(getOriginalPrice(product) * product.quantity).toFixed(2)}
                  </p>
                )}

                <p className="text-sm sm:text-base font-semibold whitespace-nowrap">
                  Rs. {(product.price * product.quantity).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between items-center text-lg mb-4">
          <p>
            Subtotal{" "}
            <span className="text-sm text-gray-500">
              ({totalItems} {totalItems === 1 ? "item" : "items"})
            </span>
          </p>
          <p>Rs. {originalSubtotal.toFixed(2)}</p>
        </div>

        {totalSavings > 0 && (
          <div className="flex justify-between items-center text-lg text-green-600 mb-4">
            <p>Discount</p>
            <p>- Rs. {totalSavings.toFixed(2)}</p>
          </div>
        )}

        <div className="flex justify-between items-center text-lg">
          <p>Shipping</p>
          <p>Free</p>
        </div>

        <div className="flex justify-between items-center text-lg font-semibold mt-4 border-t border-gray-300 pt-4">
          <p>Total</p>
          <p>Rs. {payableTotal.toFixed(2)}</p>
        </div>

        {totalSavings > 0 && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3 text-center">
            <p className="text-sm font-medium text-green-700">
              Total savings: Rs. {totalSavings.toFixed(2)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Checkout;
