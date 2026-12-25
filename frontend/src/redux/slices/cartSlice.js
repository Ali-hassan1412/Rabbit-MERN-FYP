import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { toast } from "sonner";
import { logout, loginUser, registerUser } from "./authSlice";

// Helper function to attach authentication token
const getAuthHeaders = () => {
  const token = localStorage.getItem("userToken");

  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Helper function to load cart from localStorage
const loadCartFromStorage = () => {
  const storedCart = localStorage.getItem("cart");
  return storedCart ? JSON.parse(storedCart) : { products: [], totalPrice: 0 };
};

// Helper function to save cart to localStorage
const saveCartToStorage = (cart) => {
  localStorage.setItem("cart", JSON.stringify(cart));
};

// Prevent cart operations during reconciliation
const canModifyCart = (_, { getState }) => {
  return !getState().cart.activeReconcileRequestId;
};

// Fetch cart for a user or guest
export const fetchCart = createAsyncThunk(
  "cart/fetchCart",
  async ({ guestId }, { rejectWithValue }) => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_BACKEND_URL}/api/cart`,
        {
          params: { guestId },
          headers: getAuthHeaders(),
        },
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Failed to fetch cart",
        },
      );
    }
  },
  {
    condition: canModifyCart,
  },
);

// Reconcile cart with current product availability
export const reconcileCart = createAsyncThunk(
  "cart/reconcileCart",
  async ({ guestId }, { rejectWithValue, getState, requestId }) => {
    try {
      const userId = getState().auth.user?._id;
      const token = localStorage.getItem("userToken");

      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/cart/reconcile`,
        { guestId },
        {
          headers: getAuthHeaders(),
        },
      );

      // Ignore responses from previous authentication sessions
      if (
        getState().auth.user?._id !== userId ||
        localStorage.getItem("userToken") !== token ||
        getState().cart.activeReconcileRequestId !== requestId
      ) {
        return rejectWithValue({
          message: "Cart session changed.",
        });
      }

      const { cart, adjustments } = response.data;

      // Notify customers about automatic cart corrections
      if (Array.isArray(adjustments) && adjustments.length > 0) {
        const description = adjustments
          .map((item) => {
            const name = `${item.name} (${item.size}, ${item.color})`;

            return item.acceptedQuantity === 0
              ? `${name} removed. ${item.reason}`
              : `${name}: quantity reduced from ${item.requestedQuantity} to ${item.acceptedQuantity}. ${item.reason}`;
          })
          .join("\n");

        toast.error("Your cart has been updated", {
          description,
          duration: 5000,
          descriptionClassName: "!text-white whitespace-pre-line",
        });
      }

      return { cart, adjustments };
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Unable to validate your cart. Please try again.",
        },
      );
    }
  },
  {
    condition: (_, { getState }) => {
      const state = getState().cart;

      return (
        !state.activeReconcileRequestId &&
        !state.activeFetchRequestId &&
        !state.activeAddRequestId &&
        !state.activeUpdateRequestId &&
        !state.activeRemoveRequestId &&
        !state.activeMergeRequestId &&
        !state.recovering
      );
    },
  },
);

// Add an item to the cart for a user or guest
export const addToCart = createAsyncThunk(
  "cart/addToCart",
  async (
    { productId, quantity, size, color, guestId },
    { rejectWithValue },
  ) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/cart`,
        {
          productId,
          quantity,
          size,
          color,
          guestId,
        },
        {
          headers: getAuthHeaders(),
        },
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Failed to add product to cart",
        },
      );
    }
  },
  {
    condition: canModifyCart,
  },
);

// Update the quantity of an item in the cart
export const updateCartItemQuantity = createAsyncThunk(
  "cart/updateCartItemQuantity",
  async (
    { productId, quantity, size, color, guestId },
    { rejectWithValue },
  ) => {
    try {
      const response = await axios.put(
        `${import.meta.env.VITE_BACKEND_URL}/api/cart`,
        {
          productId,
          quantity,
          size,
          color,
          guestId,
        },
        {
          headers: getAuthHeaders(),
        },
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Failed to update item quantity",
        },
      );
    }
  },
  {
    condition: canModifyCart,
  },
);

// Remove an item from the cart
export const removeFromCart = createAsyncThunk(
  "cart/removeFromCart",
  async ({ productId, guestId, size, color }, { rejectWithValue }) => {
    try {
      const response = await axios({
        method: "DELETE",
        url: `${import.meta.env.VITE_BACKEND_URL}/api/cart`,
        data: { productId, guestId, size, color },
        headers: getAuthHeaders(),
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Failed to remove item",
        },
      );
    }
  },
  {
    condition: canModifyCart,
  },
);

// Merge guest cart into user cart
export const mergeCart = createAsyncThunk(
  "cart/mergeCart",
  async ({ guestId }, { rejectWithValue, getState }) => {
    try {
      const userId = getState().auth.user?._id;
      const token = localStorage.getItem("userToken");

      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/cart/merge`,
        { guestId },
        {
          headers: getAuthHeaders(),
        },
      );

      // Prevent notifications from a previous authentication session
      if (
        getState().auth.user?._id === userId &&
        localStorage.getItem("userToken") === token
      ) {
        const adjustments = response.data.adjustments;

        if (Array.isArray(adjustments) && adjustments.length > 0) {
          const description = adjustments
            .map(
              (item) =>
                `${item.name} (${item.size}, ${item.color}): ${item.requestedQuantity} → ${item.acceptedQuantity} guest units.`,
            )
            .join("\n");

          toast.error(
            adjustments.length === 1
              ? "Cart quantity adjusted"
              : "Cart quantities adjusted",
            {
              description,
              duration: 5000,
              descriptionClassName: "!text-white whitespace-pre-line",
            },
          );
        }
      }

      // Support both existing and updated backend response formats
      return response.data.cart ?? response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Failed to merge cart",
        },
      );
    }
  },
  {
    condition: canModifyCart,
  },
);

// Recover pending guest cart merges
export const recoverPendingCartMerge = createAsyncThunk(
  "cart/recoverPendingCartMerge",
  async (_, { dispatch, getState, rejectWithValue }) => {
    const userId = getState().auth.user?._id;
    const token = localStorage.getItem("userToken");

    if (!userId || !token) return;

    const key = `pendingCartMerge:${userId}`;

    try {
      const pending = JSON.parse(localStorage.getItem(key) || "null");

      if (!pending) return;

      const guestIds = Array.isArray(pending.guestIds)
        ? pending.guestIds
        : pending.guestId
          ? [pending.guestId]
          : [];

      for (const guestId of guestIds) {
        if (
          getState().auth.user?._id !== userId ||
          localStorage.getItem("userToken") !== token
        ) {
          throw new Error("Authentication session changed.");
        }

        await dispatch(mergeCart({ guestId })).unwrap();

        const latest = JSON.parse(localStorage.getItem(key) || "null");

        const remaining = (
          latest?.guestIds || (latest?.guestId ? [latest.guestId] : [])
        ).filter((id) => id !== guestId);

        if (remaining.length === 0) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(
            key,
            JSON.stringify({
              userId,
              guestIds: remaining,
            }),
          );
        }
      }
    } catch (error) {
      return rejectWithValue({
        message: error?.message || "Failed to recover cart.",
      });
    }
  },
  {
    condition: (_, { getState }) => {
      return (
        !getState().cart.recovering && !getState().cart.activeReconcileRequestId
      );
    },
  },
);

// Cart Slice to manage the cart related stuff
const cartSlice = createSlice({
  name: "cart",
  initialState: {
    cart: loadCartFromStorage(),
    loading: false,
    recovering: false,
    activeMergeRequestId: null,
    activeRecoveryRequestId: null,
    activeFetchRequestId: null,
    activeReconcileRequestId: null,
    activeAddRequestId: null,
    activeUpdateRequestId: null,
    activeRemoveRequestId: null,
    error: null,
  },
  reducers: {
    clearCart: (state) => {
      state.cart = { products: [], totalPrice: 0 };
      state.loading = false;
      state.recovering = false;
      state.activeMergeRequestId = null;
      state.activeRecoveryRequestId = null;
      state.activeFetchRequestId = null;
      state.activeReconcileRequestId = null;
      state.activeAddRequestId = null;
      state.activeUpdateRequestId = null;
      state.activeRemoveRequestId = null;
      state.error = null;
      localStorage.removeItem("cart");
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Cart
      .addCase(fetchCart.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeFetchRequestId = action.meta.requestId;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        if (state.activeFetchRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeFetchRequestId = null;
        state.cart = action.payload;
        saveCartToStorage(action.payload);
      })
      .addCase(fetchCart.rejected, (state, action) => {
        if (state.activeFetchRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeFetchRequestId = null;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Failed to fetch cart";
      })

      // Reconcile Cart
      .addCase(reconcileCart.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeReconcileRequestId = action.meta.requestId;
      })
      .addCase(reconcileCart.fulfilled, (state, action) => {
        if (state.activeReconcileRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeReconcileRequestId = null;
        state.cart = action.payload.cart;

        saveCartToStorage(action.payload.cart);
      })
      .addCase(reconcileCart.rejected, (state, action) => {
        if (state.activeReconcileRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeReconcileRequestId = null;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Failed to validate cart.";
      })

      // Add to Cart
      .addCase(addToCart.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeAddRequestId = action.meta.requestId;
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        if (state.activeAddRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeAddRequestId = null;
        state.cart = action.payload;
        saveCartToStorage(action.payload);
      })
      .addCase(addToCart.rejected, (state, action) => {
        if (state.activeAddRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeAddRequestId = null;
        state.error = action.payload?.message || "Failed to add cart";
      })

      // Update Cart Item Quantity
      .addCase(updateCartItemQuantity.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeUpdateRequestId = action.meta.requestId;
      })
      .addCase(updateCartItemQuantity.fulfilled, (state, action) => {
        if (state.activeUpdateRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeUpdateRequestId = null;
        state.cart = action.payload;
        saveCartToStorage(action.payload);
      })
      .addCase(updateCartItemQuantity.rejected, (state, action) => {
        if (state.activeUpdateRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeUpdateRequestId = null;
        state.error =
          action.payload?.message || "Failed to update item quantity";
      })

      // Remove from Cart
      .addCase(removeFromCart.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeRemoveRequestId = action.meta.requestId;
      })
      .addCase(removeFromCart.fulfilled, (state, action) => {
        if (state.activeRemoveRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeRemoveRequestId = null;
        state.cart = action.payload;
        saveCartToStorage(action.payload);
      })
      .addCase(removeFromCart.rejected, (state, action) => {
        if (state.activeRemoveRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeRemoveRequestId = null;
        state.error = action.payload?.message || "Failed to remove item";
      })

      //   Merge Cart
      .addCase(mergeCart.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeMergeRequestId = action.meta.requestId;
      })
      .addCase(mergeCart.fulfilled, (state, action) => {
        if (state.activeMergeRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeMergeRequestId = null;
        state.cart = action.payload;
        saveCartToStorage(action.payload);
      })
      .addCase(mergeCart.rejected, (state, action) => {
        if (state.activeMergeRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeMergeRequestId = null;
        state.error = action.payload?.message || "Failed to merge cart";
      })

      // Recover Pending Cart Merge
      .addCase(recoverPendingCartMerge.pending, (state, action) => {
        state.recovering = true;
        state.activeRecoveryRequestId = action.meta.requestId;
        state.error = null;
      })
      .addCase(recoverPendingCartMerge.fulfilled, (state, action) => {
        if (state.activeRecoveryRequestId !== action.meta.requestId) return;

        state.recovering = false;
        state.activeRecoveryRequestId = null;
      })
      .addCase(recoverPendingCartMerge.rejected, (state, action) => {
        if (state.activeRecoveryRequestId !== action.meta.requestId) return;

        state.recovering = false;
        state.activeRecoveryRequestId = null;
        state.error = action.payload?.message || "Failed to recover cart.";
      })
      // Invalidate previous requests when authentication changes
      .addCase(logout, (state) => {
        state.cart = { products: [], totalPrice: 0 };
        state.loading = false;
        state.recovering = false;
        state.activeMergeRequestId = null;
        state.activeRecoveryRequestId = null;
        state.activeFetchRequestId = null;
        state.activeReconcileRequestId = null;
        state.activeAddRequestId = null;
        state.activeUpdateRequestId = null;
        state.activeRemoveRequestId = null;
        state.error = null;
        localStorage.removeItem("cart");
      })
      .addCase(loginUser.fulfilled, (state) => {
        state.loading = false;
        state.recovering = false;
        state.activeMergeRequestId = null;
        state.activeRecoveryRequestId = null;
        state.activeFetchRequestId = null;
        state.activeReconcileRequestId = null;
        state.activeAddRequestId = null;
        state.activeUpdateRequestId = null;
        state.activeRemoveRequestId = null;
      })
      .addCase(registerUser.fulfilled, (state) => {
        state.loading = false;
        state.recovering = false;
        state.activeMergeRequestId = null;
        state.activeRecoveryRequestId = null;
        state.activeFetchRequestId = null;
        state.activeReconcileRequestId = null;
        state.activeAddRequestId = null;
        state.activeUpdateRequestId = null;
        state.activeRemoveRequestId = null;
      });
  },
});

export const { clearCart } = cartSlice.actions;
export default cartSlice.reducer;
