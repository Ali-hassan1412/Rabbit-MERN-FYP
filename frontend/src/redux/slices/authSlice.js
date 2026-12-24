import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

// Retrieve user info and token from localStorage if available
const userFromStorage = localStorage.getItem("userInfo")
  ? JSON.parse(localStorage.getItem("userInfo"))
  : null;

// Check for an existing guest ID in the localStorage or generate a new One
const storedGuestId = localStorage.getItem("guestId");

const initialGuestId =
  storedGuestId &&
  /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    storedGuestId,
  )
    ? storedGuestId
    : `guest_${crypto.randomUUID()}`;

localStorage.setItem("guestId", initialGuestId);

// Store pending guest carts for recovery without duplication
const savePendingCartMerge = (userId, guestId) => {
  if (!userId || !guestId) return;

  const key = `pendingCartMerge:${userId}`;
  const existing = JSON.parse(localStorage.getItem(key) || "null");

  const guestIds = Array.isArray(existing?.guestIds)
    ? existing.guestIds
    : existing?.guestId
      ? [existing.guestId]
      : [];

  if (!guestIds.includes(guestId)) {
    guestIds.push(guestId);
  }

  localStorage.setItem(
    key,
    JSON.stringify({
      userId,
      guestIds,
    }),
  );
};

// Initial state
const initialState = {
  user: userFromStorage,
  guestId: initialGuestId,
  loading: false,
  error: null,
};

// Async Thunk for User Login
export const loginUser = createAsyncThunk(
  "auth/loginUser",
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/users/login`,
        userData,
      );
      savePendingCartMerge(
        response.data.user._id,
        localStorage.getItem("guestId"),
      );

      localStorage.setItem("userInfo", JSON.stringify(response.data.user));
      localStorage.setItem("userToken", response.data.token);

      return response.data.user; // Return the user object from the response
    } catch (error) {
      return rejectWithValue({
        message:
          error.response?.data?.message ||
          "Unable to connect or complete the request. Please try again.",
        code: error.response?.data?.code,
      });
    }
  },
);

// Async Thunk for User Registration
export const registerUser = createAsyncThunk(
  "auth/registerUser",
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/users/register`,
        userData,
      );
      savePendingCartMerge(
        response.data.user._id,
        localStorage.getItem("guestId"),
      );

      localStorage.setItem("userInfo", JSON.stringify(response.data.user));
      localStorage.setItem("userToken", response.data.token);

      return response.data.user; // Return the user object from the response
    } catch (error) {
      return rejectWithValue({
        message:
          error.response?.data?.message ||
          "Unable to connect or complete the request. Please try again.",
        code: error.response?.data?.code,
      });
    }
  },
);

// Slice
const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null;
      state.guestId = `guest_${crypto.randomUUID()}`; // Reset guest ID on logout
      localStorage.removeItem("userInfo");
      localStorage.removeItem("userToken");
      localStorage.setItem("guestId", state.guestId); // Set new guest ID in localStorage
    },
    generateNewGuestId: (state) => {
      state.guestId = `guest_${crypto.randomUUID()}`;
      localStorage.setItem("guestId", state.guestId);
    },
  },
  extraReducers: (builder) => {
    builder
      // Login User
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Something went wrong.";
      })

      // Register User
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload?.message ||
          action.error?.message ||
          "Something went wrong.";
      });
  },
});

export const { logout, generateNewGuestId } = authSlice.actions;
export default authSlice.reducer;
