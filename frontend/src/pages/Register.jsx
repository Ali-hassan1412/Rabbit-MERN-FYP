import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import register from "../assets/register.webp";
import { registerUser } from "../redux/slices/authSlice";
import { useDispatch, useSelector } from "react-redux";
import { recoverPendingCartMerge } from "../redux/slices/cartSlice";
import { toast } from "sonner";

const Register = () => {
  const [name, setName] = useState("");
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

    if (!name.trim()) {
      newErrors.name = "Name is required.";
    }

    if (!email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password.trim()) {
      newErrors.password = "Password is required.";
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters.";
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
      await dispatch(
        registerUser({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      ).unwrap();

      try {
        await dispatch(recoverPendingCartMerge()).unwrap();

        toast.success("Account created successfully!", {
          duration: 1000,
        });

        navigate(isCheckoutRedirect ? "/checkout" : "/", {
          replace: true,
        });
      } catch {
        toast.error(
          "Account created successfully, but cart recovery failed. Please refresh to retry.",
          {
            duration: 3500,
          },
        );

        navigate("/", {
          replace: true,
        });
      }
    } catch (error) {
      if (error?.code === "EMAIL_EXISTS" || error?.code === "INVALID_EMAIL") {
        setErrors({ email: true });
      } else if (error?.code === "INVALID_PASSWORD") {
        setErrors({ password: true });
      }

      toast.error(error?.message || "Unable to complete registration.", {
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
          noValidate
          onSubmit={handleSubmit}
          className="w-full max-w-md bg-white p-4 sm:p-6 lg:p-8 rounded-lg border border-gray-200 shadow-sm"
        >
          <div className="flex justify-center mb-6">
            <h2 className="text-xl font-medium">Rabbit</h2>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-4 sm:mb-6">
            Hey there! 👋
          </h2>
          <p className="text-sm sm:text-base text-center text-gray-600 mb-6">
            Enter your name, email and password to create an account.
          </p>
          <div className="mb-4">
            <label className="block text-sm font-semibold mb-2">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((prev) => ({ ...prev, name: false }));
              }}
              className={inputClass("name")}
              aria-invalid={!!errors.name}
              placeholder="Enter your name"
            />
          </div>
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
            {loading || submitting ? "Signing Up..." : "Sign Up"}
          </button>
          <p className="mt-6 text-center text-sm">
            Already have an account? &nbsp;
            <Link
              to={`/login?redirect=${encodeURIComponent(redirect)}`}
              className="text-blue-500"
            >
              Login
            </Link>
          </p>
        </form>
      </div>

      <div className="hidden md:block w-1/2 bg-gray-800">
        <div className="h-full flex flex-col justify-center items-center">
          <img
            src={register}
            alt="Create an Account"
            className="h-187 w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
};

export default Register;
