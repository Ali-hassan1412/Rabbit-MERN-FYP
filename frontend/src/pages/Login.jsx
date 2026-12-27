import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import login from "../assets/login.webp";
import { loginUser } from "../redux/slices/authSlice";
import { useDispatch, useSelector } from "react-redux";
import { recoverPendingCartMerge } from "../redux/slices/cartSlice";
import { toast } from "sonner";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading } = useSelector((state) => state.auth);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Get redirect parameter and check if it's checkout or something
  const redirect = new URLSearchParams(location.search).get("redirect") || "/";
  const isCheckoutRedirect = redirect.includes("checkout");

  const inputClass = (field) =>
    `w-full min-w-0 px-3 py-3 text-base border rounded-md outline-none transition ${
      errors[field]
        ? "border-red-500 ring-1 ring-red-500 focus:ring-2 focus:ring-red-500"
        : "border-gray-300 focus:ring-1 focus:ring-black"
    }`;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting) return;

    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password.trim()) {
      newErrors.password = "Password is required.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error(
        Object.keys(newErrors).length > 1
          ? "Please fill in all required fields."
          : Object.values(newErrors)[0],
        { duration: 2500 },
      );
      return;
    }

    setSubmitting(true);

    try {
      await dispatch(loginUser({ email: email.trim(), password })).unwrap();

      try {
        await dispatch(recoverPendingCartMerge()).unwrap();

        toast.success("Successfully signed in!", {
          duration: 1000,
        });

        navigate(isCheckoutRedirect ? "/checkout" : "/", {
          replace: true,
        });
      } catch {
        toast.error(
          "Signed in successfully, but cart recovery failed. Please refresh to retry.",
          {
            duration: 3500,
          },
        );

        navigate("/", {
          replace: true,
        });
      }
    } catch (error) {
      if (error?.code === "INVALID_CREDENTIALS") {
        setErrors({
          email: true,
          password: true,
        });
      } else if (error?.code === "INVALID_EMAIL") {
        setErrors({ email: true });
      }

      toast.error(error?.message || "Unable to complete sign in.", {
        duration: 2500,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex">
      <div className="w-full min-w-0 md:w-1/2 flex flex-col justify-center items-center px-4 py-8 sm:p-8 lg:p-12">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-full max-w-md bg-white p-4 sm:p-6 lg:p-8 rounded-lg border border-gray-200 shadow-sm"
        >
          <div className="flex justify-center mb-6">
            <h2 className="text-xl font-medium">Rabbit</h2>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-4 sm:mb-6">
            Hey there! 👋
          </h2>
          <p className="text-sm sm:text-base text-center text-gray-600 mb-6">
            Enter your email and password to sign in.
          </p>
          <div className="mb-4">
            <label className="block text-sm font-semibold mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((prev) => ({ ...prev, email: false }));
              }}
              className={inputClass("email")}
              aria-invalid={!!errors.email}
              placeholder="Enter your email address"
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-semibold mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((prev) => ({ ...prev, password: false }));
              }}
              className={inputClass("password")}
              aria-invalid={!!errors.password}
              placeholder="Enter your password"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-black text-white py-3.5 rounded-lg font-semibold enabled:hover:bg-gray-800 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={loading || submitting}
          >
            {loading || submitting ? "Signing In..." : "Sign In"}
          </button>
          <p className="mt-6 text-center text-sm">
            Don't have an account? &nbsp;
            <Link
              to={`/register?redirect=${encodeURIComponent(redirect)}`}
              className="text-blue-500"
            >
              Register
            </Link>
          </p>
        </form>
      </div>

      <div className="hidden md:block w-1/2 bg-gray-800">
        <div className="h-full flex flex-col justify-center items-center">
          <img
            src={login}
            alt="Login to Account"
            className="h-187 w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
};

export default Login;
