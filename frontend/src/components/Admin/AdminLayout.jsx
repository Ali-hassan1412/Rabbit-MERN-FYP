import { useState } from "react";
import { FaBars } from "react-icons/fa";
import AdminSidebar from "./AdminSidebar";
import { Outlet } from "react-router-dom";
const AdminLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen((previous) => !previous);
  };

  const closeSidebar = () => {
    setIsSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      {/* Mobile Toggle Button */}
      <div className="flex lg:hidden items-center px-4 py-4 bg-gray-900 text-white sticky top-0 z-30">
        <button
          type="button"
          onClick={toggleSidebar}
          className="cursor-pointer shrink-0"
          aria-label="Toggle admin sidebar"
          aria-expanded={isSidebarOpen}
        >
          <FaBars size={24} />
        </button>
        <h1 className="ml-4 text-xl font-medium">Admin Dashboard</h1>
      </div>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] h-dvh overflow-y-auto bg-gray-900 text-white transition-[translate,visibility] duration-300 ease-in-out lg:sticky lg:top-0 lg:translate-x-0 lg:shrink-0 ${
          isSidebarOpen
            ? "translate-x-0 visible"
            : "-translate-x-full invisible lg:visible"
        }`}
      >
        <AdminSidebar closeSidebar={closeSidebar} />
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 w-full p-3 sm:p-4 lg:p-6">
        <Outlet />
      </div>
    </div>
  );
};

export default AdminLayout;
