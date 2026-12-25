import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { logout, loginUser, registerUser } from "./authSlice";

// Async thunk to create a checkout session
export const createCheckout = createAsyncThunk(
  "checkout/createCheckout",
  async (checkoutData, { rejectWithValue, getState }) => {
    const userId = getState().auth.user?._id;
    const token = localStorage.getItem("userToken");

    try {
      if (!userId || !token) {
        return rejectWithValue({
          code: "AUTH_REQUIRED",
          message: "Please log in to continue.",
        });
      }
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/checkout`,
        checkoutData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      if (
        getState().auth.user?._id !== userId ||
        localStorage.getItem("userToken") !== token
      ) {
        return rejectWithValue({
          code: "SESSION_CHANGED",
          message: "Your session has changed.",
        });
      }

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          message: "Unable to create checkout. Please try again.",
        },
      );
    }
  },
);

// Async thunk to finalize checkout and create an order
export const finalizeCheckout = createAsyncThunk(
  "checkout/finalizeCheckout",
  async (checkoutId, { rejectWithValue, getState }) => {
    const userId = getState().auth.user?._id;
    const token = localStorage.getItem("userToken");

    try {
      if (!userId || !token) {
        return rejectWithValue({
          code: "AUTH_REQUIRED",
          message: "Please log in to continue.",
        });
      }
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/checkout/${checkoutId}/finalize`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (
        getState().auth.user?._id !== userId ||
        localStorage.getItem("userToken") !== token
      ) {
        return rejectWithValue({
          code: "SESSION_CHANGED",
          message: "Your session has changed.",
        });
      }

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || {
          code: "FINALIZATION_UNCONFIRMED",
          message: "Unable to confirm your order. Please try again.",
        },
      );
    }
  },
);

const initialState = {
  checkout: null,
  order: null,
  loading: false,
  finalizing: false,
  error: null,
  activeCreateRequestId: null,
  activeFinalizeRequestId: null,
};

// Slice to checkout state
const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    resetCheckout: () => ({ ...initialState }),
  },
  extraReducers: (builder) => {
    builder
      // Checkout creation
      .addCase(createCheckout.pending, (state, action) => {
        state.loading = true;
        state.checkout = null;
        state.order = null;
        state.error = null;
        state.activeCreateRequestId = action.meta.requestId;
      })

      .addCase(createCheckout.fulfilled, (state, action) => {
        if (state.activeCreateRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.checkout = action.payload;
        state.activeCreateRequestId = null;
      })

      .addCase(createCheckout.rejected, (state, action) => {
        if (state.activeCreateRequestId !== action.meta.requestId) return;

        state.loading = false;
        state.activeCreateRequestId = null;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Failed to create checkout.";
      })

      // Checkout finalization
      .addCase(finalizeCheckout.pending, (state, action) => {
        state.finalizing = true;
        state.error = null;
        state.activeFinalizeRequestId = action.meta.requestId;
      })

      .addCase(finalizeCheckout.fulfilled, (state, action) => {
        if (state.activeFinalizeRequestId !== action.meta.requestId) return;

        state.finalizing = false;
        state.order = action.payload;
        state.error = null;
        state.activeFinalizeRequestId = null;
      })

      .addCase(finalizeCheckout.rejected, (state, action) => {
        if (state.activeFinalizeRequestId !== action.meta.requestId) return;

        state.finalizing = false;
        state.activeFinalizeRequestId = null;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Failed to finalize checkout.";
      })

      // Reset checkout state when authentication changes
      .addCase(logout, () => ({ ...initialState }))
      .addCase(loginUser.fulfilled, () => ({ ...initialState }))
      .addCase(registerUser.fulfilled, () => ({ ...initialState }));
  },
});

export const { resetCheckout } = checkoutSlice.actions;

export default checkoutSlice.reducer;
