import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createCheckout,
  finalizeCheckout,
} from "../../redux/slices/checkoutSlice";

import { reconcileCart } from "../../redux/slices/cartSlice";
import { toast } from "sonner";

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
  const [shippingAddress, setShippingAddress] = useState({
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    postalCode: "",
    country: "",
    phone: "",
  });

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
        error?.code === "CART_CHANGED"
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto py-10 px-6 tracking-tighter">
      {/* Left Section  */}
      <div className="bg-white rounded-lg p-6 ">
        <h2 className="text-2xl uppercase mb-6">Checkout</h2>
        <form onSubmit={handleCreateCheckout}>
          <fieldset disabled={isCheckoutBusy || !!checkoutID}>
            <h3 className="text-lg mb-4">Contact Details</h3>
            <div className="mb-4">
              <label className="block text-gray-700">Email</label>
              <input
                type="email"
                value={user ? user.email : ""}
                className="w-full p-2 border rounded"
                disabled
              />
            </div>
            <h3 className="text-lg mb-4">Delivery </h3>

            {/* First & Last name */}
            <div className="mb-4 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-700">First Name</label>
                <input
                  type="text"
                  value={shippingAddress.firstName}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      firstName: e.target.value,
                    })
                  }
                  className="w-full p-2 border rounded "
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700">Last Name</label>
                <input
                  type="text"
                  value={shippingAddress.lastName}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      lastName: e.target.value,
                    })
                  }
                  className="w-full p-2 border rounded "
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
                  setShippingAddress({
                    ...shippingAddress,
                    address: e.target.value,
                  })
                }
                className="w-full p-2 border rounded"
                required
              />
            </div>

            {/* City & Postal Code */}
            <div className="mb-4 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-700">City</label>
                <input
                  type="text"
                  value={shippingAddress.city}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      city: e.target.value,
                    })
                  }
                  className="w-full p-2 border rounded "
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700">Postal Code</label>
                <input
                  type="text"
                  value={shippingAddress.postalCode}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      postalCode: e.target.value,
                    })
                  }
                  className="w-full p-2 border rounded "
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
                  setShippingAddress({
                    ...shippingAddress,
                    country: e.target.value,
                  })
                }
                className="w-full p-2 border rounded"
                required
              />
            </div>
            <div className="mb-4 ">
              <label className="block text-gray-700">Phone</label>
              <input
                type="tel"
                value={shippingAddress.phone}
                onChange={(e) =>
                  setShippingAddress({
                    ...shippingAddress,
                    phone: e.target.value,
                  })
                }
                className="w-full p-2 border rounded"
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
              className="w-full bg-black text-white py-3 rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed enabled:hover:bg-gray-900"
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
      <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
        <h3 className="text-lg mb-4">Order Summary</h3>
        <div className="border-t border-gray-300 py-4 mb-4">
          {(cart?.products || []).map((product, index) => (
            <div
              key={index}
              className="flex items-start justify-between py-3 border-b border-gray-300"
            >
              <div className="flex items-start">
                <Link to={`/product/${product.productId}`}>
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-20 h-24 object-cover mr-4 cursor-pointer"
                  />
                </Link>

                <div>
                  <Link
                    to={`/product/${product.productId}`}
                    className="hover:underline"
                  >
                    <h3 className="text-md font-medium">{product.name}</h3>
                  </Link>
                  <p className="text-gray-500">Size: {product.size}</p>
                  <p className="text-gray-500">Color: {product.color}</p>
                  <p className="text-gray-500">Quantity: {product.quantity}</p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-sm text-gray-500">Subtotal</p>
                <p className="text-gray-500">
                  Rs. {product.price?.toLocaleString()} &times;{" "}
                  {product.quantity}
                </p>
                <p className="text-lg">
                  Rs. {(product.price * product.quantity).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center text-lg mb-4">
          <p>Subtotal</p>
          <p>Rs. {cart?.totalPrice?.toLocaleString()}</p>
        </div>
        <div className="flex justify-between items-center text-lg">
          <p>Shipping</p>
          <p>Free</p>
        </div>
        <div className="flex justify-between items-center text-lg mt-4 border-t border-gray-300 pt-4">
          <p>Total</p>
          <p>Rs. {cart?.totalPrice?.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
