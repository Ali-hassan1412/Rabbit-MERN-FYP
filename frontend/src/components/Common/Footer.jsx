import { IoLogoInstagram } from "react-icons/io";
import { RiTwitterXLine } from "react-icons/ri";
import { TbBrandMeta } from "react-icons/tb";
import { FiPhoneCall } from "react-icons/fi";
import { Link } from "react-router-dom";
import { useState, useRef } from "react";
import axios from "axios";
import { toast } from "sonner";

const Footer = () => {
  const [currentYear] = useState(() => new Date().getFullYear());
  const [email, setEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const subscriptionLock = useRef(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();

    if (subscriptionLock.current) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setEmailError(true);
      toast.error("Please enter a valid email address.", {
        duration: 2500,
      });
      return;
    }

    subscriptionLock.current = true;
    setIsSubscribing(true);
    setEmailError(false);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/subscribe`,
        { email: normalizedEmail },
      );

      toast.success(response.data.message, {
        duration: 2500,
      });

      setEmail("");
    } catch (error) {
      const code = error.response?.data?.code;

      if (code === "INVALID_EMAIL" || code === "ALREADY_SUBSCRIBED") {
        setEmailError(true);
      }

      toast.error(
        error.response?.data?.message ||
          "Unable to subscribe. Please try again.",
        { duration: 2500 },
      );
    } finally {
      subscriptionLock.current = false;
      setIsSubscribing(false);
    }
  };
  const handleScrollToTop = () => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  };
  return (
    <footer className="border-t border-gray-200 py-8 lg:py-12">
      {/* Footer Top */}
      <div className="container mx-auto grid grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-x-4 gap-y-8 lg:gap-x-8 px-4 sm:px-6 text-left">
        {/* Newsletter */}
        <div className="col-span-2 lg:col-span-1 min-w-0">
          <h3 className="text-lg font-medium text-gray-800 mb-1">Newsletter</h3>
          <p className="text-sm leading-5 text-gray-500 mb-2">
            Be the first to hear about new products, exclusive events and online
            offers.
          </p>
          <p className="font-medium text-sm leading-5 text-gray-600 mb-2">
            Subscribe to stay updated with our latest collections.
          </p>

          {/* Newsletter form */}
          <form
            onSubmit={handleSubscribe}
            noValidate
            className="flex items-stretch w-full max-w-lg"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(false);
              }}
              placeholder="Enter your email"
              aria-label="Newsletter email address"
              aria-invalid={emailError}
              disabled={isSubscribing}
              className={`flex-1 min-w-0 px-3 py-3 text-sm border rounded-l-md
                focus:outline-none focus:ring-1 transition-all
                ${
                  emailError
                    ? "border-red-500 focus:ring-red-500"
                    : "border-gray-300 focus:ring-gray-500"
                }`}
              required
            />
            <button
              type="submit"
              disabled={isSubscribing}
              className="bg-black text-white px-3 sm:px-4 py-3 text-sm
              rounded-r-md hover:bg-gray-800 transition-all
              cursor-pointer shrink-0 whitespace-nowrap
              disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubscribing ? "Subscribing..." : "Subscribe"}
            </button>
          </form>
        </div>

        {/* Shop Links */}
        <div>
          <h3 className="text-lg font-medium text-gray-800 mb-1">Shop</h3>
          <ul className="space-y-1 text-sm leading-5 text-gray-600">
            <li>
              <Link
                to="/collections/all?gender=Men&category=Top%20Wear"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Men's Top Wear
              </Link>
            </li>
            <li>
              <Link
                to="/collections/all?gender=Women&category=Top%20Wear"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Women's Top Wear
              </Link>
            </li>
            <li>
              <Link
                to="/collections/all?gender=Men&category=Bottom%20Wear"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Men's Bottom Wear
              </Link>
            </li>
            <li>
              <Link
                to="/collections/all?gender=Women&category=Bottom%20Wear"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Women's Bottom Wear
              </Link>
            </li>
          </ul>
        </div>

        {/* Support Links */}
        {/* Support Links */}
        <div>
          <h3 className="text-lg font-medium text-gray-800 mb-1">Support</h3>

          <ul className="space-y-1 text-sm leading-5 text-gray-600">
            <li>
              <Link
                to="/faqs"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                FAQs
              </Link>
            </li>

            <li>
              <Link
                to="/features"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Features
              </Link>
            </li>

            <li>
              <Link
                to="/about"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                About Us
              </Link>
            </li>

            <li>
              <Link
                to="/contact"
                className="hover:text-gray-500 transition-colors"
                onClick={handleScrollToTop}
              >
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        {/* Follow us */}
        <div className="col-span-2 lg:col-span-1">
          <h3 className="text-lg font-medium text-gray-800 mb-1">Follow Us</h3>
          <div className="flex items-center gap-4 mb-2">
            <a
              href="https://www.facebook.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-500"
              aria-label="Facebook"
            >
              <TbBrandMeta className="h-5 w-5" />
            </a>
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-500"
              aria-label="Instagram"
            >
              <IoLogoInstagram className="h-5 w-5" />
            </a>
            <a
              href="https://x.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-500"
              aria-label="X"
            >
              <RiTwitterXLine className="h-4 w-4" />
            </a>
          </div>
          <a
            href="tel:+923101111329"
            className="inline-flex items-center gap-2 text-sm text-gray-700 hover:text-black transition-colors"
          >
            <FiPhoneCall className="w-4 h-4 shrink-0" />
            <span>0310-1111-329</span>
          </a>
        </div>
      </div>

      {/* Footer Bottom */}
      <div className="container mx-auto mt-8 lg:mt-12 px-4 border-t border-gray-200 pt-6">
        <p className="text-gray-500 text-sm tracking-tighter text-center">
          © {currentYear}, Rabbit. All Rights Reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
