import { useDispatch, useSelector } from "react-redux";
import MyOrdersPage from "./MyOrdersPage";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { logout } from "../redux/slices/authSlice";
import { clearCart } from "../redux/slices/cartSlice";
import { toast } from "sonner";

const Profile = () => {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const handleLogout = () => {
    dispatch(logout());
    dispatch(clearCart());

    toast.success("Successfully signed out!", {
      duration: 2000,
    });

    navigate("/login", { replace: true });
  };

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        {/* Customer Information */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-gray-300 rounded-lg shadow-sm p-4 sm:p-6 mb-6">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold wrap-break-words">
              {user?.name}
            </h1>

            <p className="text-gray-600 mt-1 break-all">{user?.email}</p>
          </div>

          <button
            onClick={handleLogout}
            className="w-full sm:w-auto bg-red-500 text-white py-2 px-5 rounded hover:bg-red-600 cursor-pointer"
          >
            Logout
          </button>
        </div>

        {/* Full Width Orders Section */}
        <div className="w-full min-w-0">
          <MyOrdersPage />
        </div>
      </div>
    </div>
  );
};

export default Profile;
