import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  reconcileCart,
  recoverPendingCartMerge,
} from "../../redux/slices/cartSlice";
import { toast } from "sonner";
import Footer from "../Common/Footer";
import Header from "../Common/Header";
import AIChatbot from "../AI/AIChatbot";

const UserLayout = () => {
  const dispatch = useDispatch();
  const { guestId } = useSelector((state) => state.auth);

  // Recover pending cart merges before reconciling the latest cart
  useEffect(() => {
    let cancelled = false;

    const initializeCart = async () => {
      const token = localStorage.getItem("userToken");
      const storedGuestId = localStorage.getItem("guestId");

      try {
        if (token) {
          await dispatch(recoverPendingCartMerge()).unwrap();
        }

        if (
          cancelled ||
          localStorage.getItem("userToken") !== token ||
          localStorage.getItem("guestId") !== storedGuestId
        ) {
          return;
        }

        await dispatch(reconcileCart({ guestId })).unwrap();
      } catch (error) {
        if (cancelled || error?.name === "ConditionError") return;

        if (
          localStorage.getItem("userToken") !== token ||
          localStorage.getItem("guestId") !== storedGuestId
        ) {
          return;
        }

        toast.error(
          "Unable to synchronize your cart. Please refresh to retry.",
          {
            duration: 2500,
          },
        );
      }
    };

    const timer = setTimeout(() => {
      initializeCart();
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dispatch, guestId]);

  return (
    <>
      <Header />

      <main>
        <Outlet />
      </main>

      <Footer />

      <AIChatbot />
    </>
  );
};

export default UserLayout;
