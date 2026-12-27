import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { HiOutlineMagnifyingGlass, HiOutlineXMark } from "react-icons/hi2";
import {
  addUser,
  deleteUser,
  fetchUsers,
  updateUser,
} from "../../redux/slices/adminSlice";

const UserManagement = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const operationLock = useRef(false);
  const confirmationToastRef = useRef(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [searchTerm, setSearchTerm] = useState("");

  const { user } = useSelector((state) => state.auth);
  const isCurrentUser = (userId) => user?._id === userId;
  const { users, loading, error } = useSelector((state) => state.admin);
  const adminCount = users.filter((item) => item.role === "admin").length;

  const isLastAdmin = (userId) =>
    adminCount === 1 &&
    users.some((item) => item._id === userId && item.role === "admin");

  const isOwner = (userId) =>
    users.some((item) => item._id === userId && item.isOwner === true);

  const isProtectedUser = (userId) =>
    isCurrentUser(userId) || isOwner(userId) || isLastAdmin(userId);

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredUsers = users.filter(
    (item) =>
      item.name.toLowerCase().includes(normalizedSearch) ||
      item.email.toLowerCase().includes(normalizedSearch),
  );

  useEffect(() => {
    if (user && user.role !== "admin") {
      navigate("/");
    }
  }, [user, navigate]);

  useEffect(() => {
    if (user && user.role === "admin") {
      dispatch(fetchUsers());
    }
  }, [dispatch, user]);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "customer", // Default role
  });

  useEffect(() => {
    return () => {
      if (confirmationToastRef.current !== null) {
        toast.dismiss(confirmationToastRef.current);
        confirmationToastRef.current = null;
      }
    };
  }, []);

  const inputClass = (field) =>
    `w-full min-w-0 px-3 py-3 text-base border rounded-md outline-none transition ${
      errors[field]
        ? "border-red-500 ring-1 ring-red-500 focus:ring-2 focus:ring-red-500"
        : "border-gray-300 focus:ring-1 focus:ring-black"
    }`;

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: false,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (operationLock.current || loading) return;

    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required.";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!formData.password.trim()) {
      newErrors.password = "Password is required.";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error(Object.values(newErrors)[0], {
        duration: 2500,
      });
      return;
    }

    operationLock.current = true;
    setIsBusy(true);

    try {
      await dispatch(
        addUser({
          ...formData,
          name: formData.name.trim(),
          email: formData.email.trim(),
        }),
      ).unwrap();

      toast.success("User created successfully!", {
        duration: 2000,
      });

      setFormData({
        name: "",
        email: "",
        password: "",
        role: "customer",
      });

      setErrors({});
    } catch (error) {
      if (error?.code === "EMAIL_EXISTS" || error?.code === "INVALID_EMAIL") {
        setErrors({ email: true });
      } else if (error?.code === "INVALID_NAME") {
        setErrors({ name: true });
      } else if (error?.code === "INVALID_PASSWORD") {
        setErrors({ password: true });
      }

      toast.error(error?.message || "Unable to create user.", {
        duration: 2500,
      });
    } finally {
      operationLock.current = false;
      setIsBusy(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    if (isProtectedUser(userId) || operationLock.current || loading) return;

    operationLock.current = true;
    setIsBusy(true);

    try {
      await dispatch(updateUser({ id: userId, role: newRole })).unwrap();

      toast.success("User role updated successfully!", {
        duration: 2000,
      });
    } catch (error) {
      toast.error(error?.message || "Unable to update user role.", {
        duration: 2500,
      });
    } finally {
      operationLock.current = false;
      setIsBusy(false);
    }
  };

  const handleDeleteUser = (userId) => {
    if (isProtectedUser(userId) || operationLock.current || loading) return;

    const targetUser = users.find((item) => item._id === userId);

    if (!targetUser) return;

    operationLock.current = true;
    setIsBusy(true);

    const unlock = () => {
      operationLock.current = false;
      setIsBusy(false);
      confirmationToastRef.current = null;
    };

    confirmationToastRef.current = toast.custom(
      (t) => (
        <div className="w-full bg-black text-white border border-gray-700 rounded-xl p-4 shadow-lg">
          <h3 className="text-lg font-semibold text-red-400 mb-2">
            Delete User?
          </h3>

          <p className="font-medium wrap-break-words">{targetUser.name}</p>

          <p className="text-sm text-gray-400 mb-3 break-all">
            {targetUser.email}
          </p>

          <p className="text-sm text-gray-300 mb-4">
            Are you sure you want to delete this user? This action cannot be
            undone.
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                unlock();
                toast.dismiss(t);
              }}
              className="flex-1 bg-gray-700 hover:bg-gray-600 py-2 rounded-md cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={async () => {
                if (operationLock.current !== true) return;

                operationLock.current = "deleting";
                toast.dismiss(t);

                try {
                  await dispatch(deleteUser(userId)).unwrap();

                  toast.success("User deleted successfully!", {
                    duration: 2000,
                  });
                } catch (error) {
                  toast.error(error?.message || "Unable to delete user.", {
                    duration: 2500,
                  });
                } finally {
                  unlock();
                }
              }}
              className="flex-1 bg-red-600 hover:bg-red-700 py-2 rounded-md cursor-pointer"
            >
              Delete User
            </button>
          </div>
        </div>
      ),
      {
        duration: Infinity,
        dismissible: false,
        onDismiss: () => {
          if (operationLock.current === true) {
            unlock();
          }
        },
      },
    );
  };

  return (
    <div className="max-w-7xl mx-auto w-full min-w-0">
      <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">
        User Management
      </h2>
      {loading && <p>Loading...</p>}
      {error && <p>Error: {error}</p>}
      {/* Add New User Form */}
      <div className="p-4 sm:p-6 rounded-lg border border-gray-200 shadow-sm mb-6">
        <h3 className="text-lg font-bold mb-4">Add New User</h3>
        <form onSubmit={handleSubmit} noValidate>
          {/* name */}
          <div className="mb-4">
            <label className="block text-gray-700">Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className={inputClass("name")}
              aria-invalid={!!errors.name}
              disabled={isBusy || loading}
              required
            />
          </div>

          {/* email */}
          <div className="mb-4">
            <label className="block text-gray-700">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={inputClass("email")}
              aria-invalid={!!errors.email}
              disabled={isBusy || loading}
              required
            />
          </div>

          {/* password */}
          <div className="mb-4">
            <label className="block text-gray-700">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className={inputClass("password")}
              aria-invalid={!!errors.password}
              disabled={isBusy || loading}
              required
            />
          </div>

          {/* Role */}
          <div className="mb-4">
            <label className="block text-gray-700">Role</label>
            <select
              name="role"
              value={formData.role}
              disabled={isBusy || loading}
              onChange={handleChange}
              className="w-full min-w-0 px-3 py-3 text-base border border-gray-300 rounded-md outline-none focus:border-black cursor-pointer"
            >
              <option value="customer">Customer</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={isBusy || loading}
            className="w-full sm:w-auto bg-green-500 text-white py-3 px-6 rounded-md font-medium enabled:hover:bg-green-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isBusy && loading ? "Adding User..." : "Add User"}
          </button>
        </form>
      </div>

      {/* User List Heading */}
      <h3 className="text-lg sm:text-xl font-bold mb-4">Registered Users</h3>
      {/* User Search */}
      <div className="mb-6">
        <div className="relative w-full sm:max-w-md">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search users by name or email..."
            aria-label="Search users by name or email"
            className="w-full border border-gray-300 rounded-md py-2.5 pl-10 pr-10 text-base outline-none focus:ring-1 focus:ring-black"
          />

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black cursor-pointer"
            >
              <HiOutlineXMark className="w-5 h-5" />
            </button>
          )}
        </div>

        <p className="text-sm text-gray-500 mt-2">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </div>

      {/* Mobile User Cards */}
      <div
        className={`lg:hidden space-y-3 ${normalizedSearch ? "min-h-dvh" : ""}`}
      >
        {filteredUsers.length > 0 ? (
          filteredUsers.map((managedUser) => (
            <div
              key={managedUser._id}
              className="border border-gray-200 rounded-lg p-4 shadow-sm bg-white"
            >
              {/* User Information */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="text-base font-semibold min-w-0 wrap-break-words">
                  {managedUser.name}
                  {isOwner(managedUser._id) ? (
                    <span className="ml-2 text-xs font-semibold text-purple-700">
                      (Owner)
                    </span>
                  ) : isLastAdmin(managedUser._id) ? (
                    <span className="ml-2 text-xs font-medium text-amber-600">
                      (Last Admin)
                    </span>
                  ) : null}
                  {isCurrentUser(managedUser._id) && (
                    <span className="ml-2 text-xs font-medium text-blue-600">
                      (You)
                    </span>
                  )}
                </h4>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                    managedUser.role === "admin"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {managedUser.role === "admin" ? "Admin" : "Customer"}
                </span>
              </div>

              <p className="text-sm text-gray-500 mt-1 break-all">
                {managedUser.email}
              </p>

              {/* User Role */}
              <div className="border-t border-gray-200 mt-3 pt-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  User Role
                </label>

                <select
                  disabled={
                    isProtectedUser(managedUser._id) || isBusy || loading
                  }
                  value={managedUser.role}
                  onChange={(e) =>
                    handleRoleChange(managedUser._id, e.target.value)
                  }
                  aria-label={`Role for ${managedUser.name}`}
                  className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-md cursor-pointer outline-none focus:border-black disabled:bg-gray-100 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="customer">Customer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {/* Delete User */}
              <button
                type="button"
                onClick={() => handleDeleteUser(managedUser._id)}
                disabled={isProtectedUser(managedUser._id) || isBusy || loading}
                className="w-full mt-3 bg-red-500 text-white py-2.5 rounded-md text-sm font-medium enabled:hover:bg-red-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete User
              </button>
            </div>
          ))
        ) : (
          <p className="text-center text-gray-500 py-6">
            {normalizedSearch ? "No matching users found." : "No users found."}
          </p>
        )}
      </div>

      {/* Desktop User Table */}
      <div className={`hidden lg:block ${normalizedSearch ? "min-h-dvh" : ""}`}>
        <div className="overflow-x-auto shadow-md rounded-lg border border-gray-300">
          <table className="min-w-full text-left text-gray-500">
            <thead className="bg-gray-200 text-xs uppercase text-gray-700">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr
                  key={user._id}
                  className="border-b border-gray-200 hover:bg-gray-50"
                >
                  <td className="p-4 font-medium text-gray-900 whitespace-nowrap">
                    {user.name}
                    {isOwner(user._id) ? (
                      <span className="ml-2 text-xs font-semibold text-purple-700">
                        (Owner)
                      </span>
                    ) : isLastAdmin(user._id) ? (
                      <span className="ml-2 text-xs font-medium text-amber-600">
                        (Last Admin)
                      </span>
                    ) : null}
                    {isCurrentUser(user._id) && (
                      <span className="ml-2 text-xs font-medium text-blue-600">
                        (You)
                      </span>
                    )}
                  </td>
                  <td className="p-4">{user.email}</td>
                  <td className="p-4">
                    <select
                      value={user.role}
                      disabled={isProtectedUser(user._id) || isBusy || loading}
                      onChange={(e) =>
                        handleRoleChange(user._id, e.target.value)
                      }
                      className="p-2 border border-gray-200 rounded cursor-pointer disabled:bg-gray-100 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => handleDeleteUser(user._id)}
                      disabled={isProtectedUser(user._id) || isBusy || loading}
                      className="bg-red-500 text-white px-4 py-2 rounded enabled:hover:bg-red-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-gray-500">
                    {normalizedSearch
                      ? "No matching users found."
                      : "No users found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
