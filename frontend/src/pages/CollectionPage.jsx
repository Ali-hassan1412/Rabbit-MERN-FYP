import { useEffect, useRef, useState } from "react";
import { FaFilter } from "react-icons/fa";
import FilterSidebar from "../components/Products/FilterSidebar";
import SortOptions from "../components/Products/SortOptions";
import ProductGrid from "../components/Products/ProductGrid";
import { useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchProductsByFilters } from "../redux/slices/productsSlice";

const CollectionPage = () => {
  const { collection } = useParams();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { products, loading, error } = useSelector((state) => state.products);

  const sidebarRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const queryParams = Object.fromEntries([...searchParams]);

    dispatch(fetchProductsByFilters({ collection, ...queryParams }));
  }, [dispatch, collection, searchParams]);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleClickOutside = (e) => {
    // Close sidebar if clicked outside
    if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
      setIsSidebarOpen(false);
    }
  };

  useEffect(() => {
    // Add Event Listener for clicks
    document.addEventListener("mousedown", handleClickOutside);
    // clean event listener
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const gender = searchParams.get("gender");
  const category = searchParams.get("category");

  const getCollectionTitle = () => {
    if (gender && category) {
      return `${gender}'s ${category}`;
    }

    if (gender) {
      return `${gender}'s Collection`;
    }

    if (category) {
      return category;
    }

    return "All Collections";
  };

  return (
    <div className="flex flex-col lg:flex-row">
      {/* mobile Filter Button */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden mx-4 mt-4 border border-gray-300 rounded-md py-3 flex justify-center items-center cursor-pointer"
      >
        <FaFilter className="mr-2" /> Filters
      </button>

      {/* Filter Sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <div
        ref={sidebarRef}
        className={`${isSidebarOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 z-50 left-0 w-72 max-w-[85vw] bg-white shadow-xl lg:shadow-none overflow-y-auto transition-transform duration-300 lg:static lg:translate-none lg:z-auto lg:w-64 lg:shrink-0`}
      >
        <FilterSidebar />
      </div>
      <div className="flex-1 min-w-0 p-3 sm:p-4 lg:p-6">
        <h2 className="text-xl sm:text-2xl uppercase font-semibold px-2 sm:px-3.5 mb-3 wrap-break-words">
          {getCollectionTitle()}
        </h2>

        {/* Sort Options */}
        <SortOptions />

        {/* Product Grid */}
        <ProductGrid products={products} loading={loading} error={error} />
      </div>
    </div>
  );
};

export default CollectionPage;
