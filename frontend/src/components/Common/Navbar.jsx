import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  HiOutlineUser,
  HiOutlineShoppingBag,
  HiBars3BottomRight,
} from "react-icons/hi2";
import SearchBar from "./SearchBar";
import CartDrawer from "../Layout/CartDrawer";
import { IoMdClose } from "react-icons/io";
import { useSelector } from "react-redux";

// Link component is used for navigation between different routes in a React application. It allows users to navigate to different pages without reloading the entire page, providing a smoother user experience. The Link component is part of the react-router-dom library and is commonly used in single-page applications (SPAs) built with React.

const Navbar = () => {
  // these variable is used to open cart drawer and hamburger(mobile) when the user click on icon and close it when the user click on the close button or icon.
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const { cart } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.auth);

  const cartItemCount =
    cart?.products?.reduce((total, product) => total + product.quantity, 0) ||
    0;

  const toggleNavDrawer = () => {
    setDrawerOpen(false);
    setNavDrawerOpen((prev) => !prev);
  };

  const toggleCartDrawer = () => {
    setNavDrawerOpen(false);
    setDrawerOpen((prev) => !prev);
  };

  const closeCartDrawer = () => {
    setDrawerOpen(false);
  };

  const closeNavDrawer = () => {
    setNavDrawerOpen(false);
  };

  // Close drawers when the Escape key is pressed
  useEffect(() => {
    if (!drawerOpen && !navDrawerOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setNavDrawerOpen(false);

        // Remove focus from the active button
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [drawerOpen, navDrawerOpen]);

  return (
    <>
      {/* Navbar Container */}
      <nav className="container mx-auto flex items-center justify-between py-4 px-6">
        {/* Left Logo */}
        <div>
          <Link to="/" className="text-2xl font-medium">
            Rabbit
          </Link>
        </div>

        {/* Center Navigation Links */}
        <div className="hidden md:flex items-center gap-2 lg:gap-4 xl:gap-6 whitespace-nowrap">
          <Link
            to="/collections/all"
            className="text-gray-700 hover:text-black text-xs lg:text-sm font-medium uppercase"
          >
            All Collections
          </Link>
          <Link
            to="/collections/all?gender=Men"
            className="text-gray-700 hover:text-black text-xs lg:text-sm font-medium uppercase"
          >
            Men
          </Link>
          <Link
            to="/collections/all?gender=Women"
            className="text-gray-700 hover:text-black text-xs lg:text-sm font-medium uppercase"
          >
            Women
          </Link>
          <Link
            to="/collections/all?category=Top Wear"
            className="text-gray-700 hover:text-black text-xs lg:text-sm font-medium uppercase"
          >
            Top Wear
          </Link>
          <Link
            to="/collections/all?category=Bottom Wear"
            className="text-gray-700 hover:text-black text-xs lg:text-sm font-medium uppercase"
          >
            Bottom Wear
          </Link>
        </div>

        {/* Right Icons */}
        <div className="flex items-center space-x-4">
          {user && user.role === "admin" && (
            <Link
              to="/admin"
              className="block px-2 py-1 rounded text-sm border border-gray-200 hover:bg-gray-100"
            >
              Admin
            </Link>
          )}

          <Link
            to={user ? "/profile" : "/login"}
            className="flex items-center gap-1 text-gray-700 hover:text-black"
          >
            <HiOutlineUser className="h-6 w-6 shrink-0" />

            {user?.name && (
              <span className="text-xs lg:text-sm font-medium max-w-16 lg:max-w-24 truncate">
                {user.name.trim().split(/\s+/)[0]}
              </span>
            )}
          </Link>

          <button
            onClick={toggleCartDrawer}
            className="relative hover:text-black cursor-pointer"
          >
            <HiOutlineShoppingBag className="h-6 w-6 text-gray-700" />
            {cartItemCount > 0 && (
              <span className="absolute -top-1 bg-rabbit-red text-white text-xs rounded-full px-2 py-0.5">
                {cartItemCount}
              </span>
            )}
          </button>

          {/* Search icon  */}
          <div className="overflow-hidden">
            <SearchBar />
          </div>

          {/* Hamburger icon */}
          <button onClick={toggleNavDrawer} className="md:hidden">
            <HiBars3BottomRight className="h-6 w-6 text-gray-700" />
          </button>
        </div>
      </nav>

      {/* Cart Drawer */}
      <CartDrawer drawerOpen={drawerOpen} closeCartDrawer={closeCartDrawer} />

      {/* Mobile navigation backdrop */}
      {navDrawerOpen && (
        <button
          type="button"
          className="fixed inset-0 w-full h-full bg-black/40 z-40 touch-manipulation cursor-default"
          onClick={closeNavDrawer}
          aria-label="Close navigation menu"
        />
      )}

      {/* Hamburger for mobile */}
      <div
        className={`fixed top-0 left-0 w-3/4 sm:w-1/2 md:w-1/3 h-full bg-white shadow-lg transform transition-transform duration-300 z-50 ${
          navDrawerOpen
            ? "translate-x-0"
            : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex justify-end p-4">
          <button onClick={closeNavDrawer} aria-label="Close navigation menu">
            <IoMdClose className="h-6 w-6 text-gray-600 hover:text-black" />
          </button>
        </div>

        {/* Nav Links for mobile */}
        <div className="p-4">
          <h2 className="text-xl font-semibold mb-4">Menu</h2>
          <nav className="space-y-4">
            <Link
              to="/collections/all"
              onClick={closeNavDrawer}
              className="block text-gray-600 hover:text-black"
            >
              All Collections
            </Link>
            <Link
              to="/collections/all?gender=Men"
              onClick={closeNavDrawer}
              className="block text-gray-600 hover:text-black"
            >
              Men
            </Link>
            <Link
              to="/collections/all?gender=Women"
              onClick={closeNavDrawer}
              className="block text-gray-600 hover:text-black"
            >
              Women
            </Link>
            <Link
              to="/collections/all?category=Top Wear"
              onClick={closeNavDrawer}
              className="block text-gray-600 hover:text-black"
            >
              Top Wear
            </Link>
            <Link
              to="/collections/all?category=Bottom Wear"
              onClick={closeNavDrawer}
              className="block text-gray-600 hover:text-black"
            >
              Bottom Wear
            </Link>
          </nav>
        </div>
      </div>
    </>
  );
};

export default Navbar;
