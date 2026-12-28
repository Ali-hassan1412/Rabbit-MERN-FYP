import { useState, useEffect, useRef } from "react";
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [navbarVisible, setNavbarVisible] = useState(true);
  const lastScrollY = useRef(0);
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

  useEffect(() => {
    lastScrollY.current = Math.max(0, window.scrollY);

    const handleScroll = () => {
      const currentScrollY = Math.max(0, window.scrollY);

      if (currentScrollY <= 80 || drawerOpen || navDrawerOpen || searchOpen) {
        setNavbarVisible(true);
        lastScrollY.current = currentScrollY;
        return;
      }

      const scrollDifference = currentScrollY - lastScrollY.current;

      if (Math.abs(scrollDifference) < 4) return;

      setNavbarVisible(scrollDifference < 0);
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [drawerOpen, navDrawerOpen, searchOpen]);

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
      <header
        className={`sticky top-0 z-30 bg-white border-b border-gray-200 transition-[translate] duration-300 ease-in-out motion-reduce:transition-none has-focus-visible:translate-y-0 ${
          navbarVisible || drawerOpen || navDrawerOpen || searchOpen
            ? "translate-y-0"
            : "-translate-y-full"
        }`}
      >
        <nav className="container mx-auto flex items-center justify-between gap-3 py-4 px-4 sm:px-6">
          {/* Left Logo */}
          <div>
            <Link to="/" className="text-2xl font-medium whitespace-nowrap">
              Rabbit
            </Link>
          </div>

          {/* Center Navigation Links */}
          <div className="hidden lg:flex items-center gap-3 xl:gap-6 whitespace-nowrap">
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
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {user && user.role === "admin" && (
              <Link
                to="/admin"
                className="hidden lg:block px-2 py-1 rounded text-sm border border-gray-200 hover:bg-gray-100"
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
                <span className="text-xs sm:text-sm font-medium max-w-12 sm:max-w-16 xl:max-w-24 truncate">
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
                <span className="absolute -top-2 -right-2 bg-rabbit-red text-white text-[10px] font-medium rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </button>

            {/* Search icon  */}
            <div>
              <SearchBar isOpen={searchOpen} setIsOpen={setSearchOpen} />
            </div>

            {/* Hamburger icon */}
            <button
              type="button"
              onClick={toggleNavDrawer}
              aria-label="Open navigation menu"
              aria-expanded={navDrawerOpen}
              className="lg:hidden cursor-pointer"
            >
              <HiBars3BottomRight className="h-6 w-6 text-gray-700" />
            </button>
          </div>
        </nav>
      </header>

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
        className={`fixed top-0 left-0 w-3/4 max-w-80 h-dvh overflow-y-auto bg-white shadow-lg transition-[translate,visibility] duration-300 ease-in-out z-50 ${
          navDrawerOpen
            ? "translate-x-0 visible"
            : "-translate-x-full invisible pointer-events-none"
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
            {user?.role === "admin" && (
              <Link
                to="/admin"
                onClick={closeNavDrawer}
                className="block bg-gray-900 text-white text-center font-medium px-4 py-3 rounded-md mb-6"
              >
                Admin Dashboard
              </Link>
            )}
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
