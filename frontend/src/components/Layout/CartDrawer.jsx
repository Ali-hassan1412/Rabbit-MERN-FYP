import { IoMdClose } from "react-icons/io";
import CartContents from "../Cart/CartContents";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useEffect, useLayoutEffect, useRef } from "react";
import { reconcileCart } from "../../redux/slices/cartSlice";
import { toast } from "sonner";

const CartDrawer = ({ drawerOpen, closeCartDrawer }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, guestId } = useSelector((state) => state.auth);
  const { cart, loading, recovering, activeReconcileRequestId } = useSelector(
    (state) => state.cart,
  );
  const userId = user ? user._id : null;

  const checkoutAttemptRef = useRef(0);

  // Invalidate pending checkout navigation when the drawer
  // closes, the customer session changes, or the component unmounts
  useLayoutEffect(() => {
    return () => {
      checkoutAttemptRef.current += 1;
    };
  }, [drawerOpen, userId, guestId]);

  // Validate cart whenever the drawer opens
  useEffect(() => {
    if (!drawerOpen) return;

    let cancelled = false;

    const validateCart = async () => {
      try {
        await dispatch(reconcileCart({ guestId })).unwrap();
      } catch (error) {
        if (cancelled || error?.name === "ConditionError") return;

        toast.error(
          error?.message || "Unable to validate your cart. Please try again.",
          {
            duration: 2500,
          },
        );
      }
    };

    const timer = setTimeout(validateCart, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [drawerOpen, dispatch, guestId, userId]);

  const handleCheckout = async () => {
    if (!drawerOpen || loading || recovering || activeReconcileRequestId)
      return;

    const attemptId = ++checkoutAttemptRef.current;

    try {
      const result = await dispatch(reconcileCart({ guestId })).unwrap();

      // Stop navigation if the checkout attempt was cancelled
      if (attemptId !== checkoutAttemptRef.current) return;

      // Keep the drawer open if the cart was corrected
      if (result.adjustments.length > 0) return;

      // Prevent checkout if the cart is empty
      if (!result.cart?.products?.length) return;

      closeCartDrawer();

      if (!user) {
        navigate("/login?redirect=checkout");
      } else {
        navigate("/checkout");
      }
    } catch (error) {
      if (
        attemptId !== checkoutAttemptRef.current ||
        error?.name === "ConditionError"
      )
        return;

      toast.error(
        error?.message || "Unable to validate your cart. Please try again.",
        {
          duration: 2500,
        },
      );
    }
  };
  return (
    <>
      {/* Cart drawer backdrop */}
      {drawerOpen && (
        <button
          type="button"
          className="fixed inset-0 w-full h-full bg-black/40 z-70 touch-manipulation cursor-default"
          onClick={closeCartDrawer}
          aria-label="Close cart drawer"
        />
      )}

      <div
        className={`fixed top-0 left-0 w-full max-w-md md:max-w-120 h-dvh bg-white shadow-lg transform transition-transform duration-300 flex flex-col z-80 ${drawerOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"}`}
      >
        {/* Close Button */}
        <div className="flex justify-end p-3 sm:p-4 shrink-0 border-b border-gray-100">
          <button onClick={closeCartDrawer}>
            <IoMdClose className="h-6 w-6 text-gray-600 cursor-pointer hover:text-black" />
          </button>
        </div>

        {/* Cart content with scroll */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto overflow-x-hidden">
          <h2 className="text-xl font-semibold mb-4">Your Cart</h2>
          {cart && cart?.products?.length > 0 ? (
            <CartContents
              cart={cart}
              userId={userId}
              guestId={guestId}
              closeCartDrawer={closeCartDrawer}
            />
          ) : (
            <p>Your cart is empty.</p>
          )}
        </div>

        {/* Checkout Button at the bottom */}
        <div className="p-3 sm:p-4 bg-white shrink-0 border-t border-gray-200">
          {cart && cart?.products?.length > 0 && (
            <>
              <button
                onClick={handleCheckout}
                disabled={loading || recovering || !!activeReconcileRequestId}
                className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-gray-800 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {activeReconcileRequestId ? "Validating Cart..." : "Checkout"}
              </button>
              <p className="text-sm tracking-tighter text-gray-500 mt-2 text-center">
                Free shipping. Cash on Delivery available.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default CartDrawer;
