import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineXMark,
  HiOutlinePaperAirplane,
  HiOutlineArrowPath,
  HiOutlineSparkles,
  HiOutlineShoppingBag,
  HiOutlineCurrencyDollar,
  HiOutlineSwatch,
  HiOutlineArrowUpRight,
} from "react-icons/hi2";

const welcomeMessage = {
  id: "welcome",
  role: "assistant",
  text: "Hey there! 👋 Welcome to Rabbit.\n\nI'm your Rabbit Assistant, here to help you discover styles that match your taste, find the perfect fit, and shop within your budget.\n\nWhat are you looking for today?",
  products: [],
};

const suggestions = [
  {
    label: "Find my style",
    message: "Help me discover some clothing styles.",
    icon: HiOutlineShoppingBag,
  },
  {
    label: "Shop within my budget",
    message: "Help me find affordable clothing.",
    icon: HiOutlineCurrencyDollar,
  },
  {
    label: "Check size and color availability",
    message: "Help me find available sizes and colors.",
    icon: HiOutlineSwatch,
  },
];

const formatPrice = (price) => `Rs. ${Number(price).toFixed(2)}`;

const AIChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const requestRef = useRef(null);
  const toggleButtonRef = useRef(null);

  // Scroll to the beginning of the latest response
  useEffect(() => {
    if (!isOpen || !messagesContainerRef.current) return;

    const container = messagesContainerRef.current;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const behavior = reducedMotion ? "instant" : "smooth";

    if (messages.length === 1 && !isLoading) {
      container.scrollTo({
        top: 0,
        behavior: "instant",
      });
      return;
    }

    if (isLoading) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior,
      });
      return;
    }

    const latestMessage = container.querySelector(":scope > div:last-child");

    if (latestMessage) {
      const top =
        latestMessage.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        16;

      container.scrollTo({
        top: Math.max(0, top),
        behavior,
      });
    }
  }, [messages, isLoading, isOpen]);

  // Focus the input after the opening animation
  useEffect(() => {
    if (!isOpen) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const timer = setTimeout(
      () => {
        inputRef.current?.focus({ preventScroll: true });
      },
      reducedMotion ? 0 : 300,
    );

    return () => clearTimeout(timer);
  }, [isOpen]);

  // Cancel pending requests when the component unmounts
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  const closeChat = () => {
    toggleButtonRef.current?.focus({ preventScroll: true });
    setIsOpen(false);
  };

  // Close the chat using the Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        toggleButtonRef.current?.focus({
          preventScroll: true,
        });
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const sendMessage = async (value) => {
    const message = value.trim();

    if (!message || message.length > 1000 || requestRef.current) {
      return;
    }

    const history = messages
      .filter((entry) => entry.id !== "welcome" && !entry.isError)
      .slice(-10)
      .map((entry) => ({
        role: entry.role,
        text: entry.text,
        productIds: (entry.products || []).map((product) => product._id),
      }));

    const controller = new AbortController();
    requestRef.current = controller;

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: message,
      products: [],
    };

    setMessages((previous) => [...previous, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/ai/chat`,
        { message, history },
        {
          signal: controller.signal,
          timeout: 60000,
        },
      );

      if (controller.signal.aborted) return;

      const assistantMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text:
          response.data.reply ||
          "I couldn't find an answer. Could you try asking differently?",
        products: Array.isArray(response.data.products)
          ? response.data.products
          : [],
      };

      setMessages((previous) => [...previous, assistantMessage]);
    } catch (error) {
      if (controller.signal.aborted) return;

      let errorMessage =
        "Something went wrong on my end. Please try again in a moment.";

      if (error.response?.status === 429) {
        errorMessage =
          "I'm a little busy right now. Please give me a moment and try again.";
      } else if (error.code === "ECONNABORTED") {
        errorMessage = "That took longer than expected. Could you try again?";
      } else if (error.response?.status === 503) {
        errorMessage =
          "Rabbit Assistant is temporarily unavailable. Please try again shortly.";
      }

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: errorMessage,
          products: [],
          isError: true,
        },
      ]);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const resetChat = () => {
    requestRef.current?.abort();
    requestRef.current = null;

    setMessages([welcomeMessage]);
    setInput("");
    setIsLoading(false);

    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {/* Invisible backdrop to prevent clicks on underlying content */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={closeChat}
          className="pointer-events-auto fixed inset-0 -z-10 bg-transparent"
        />
      )}
      {/* Animated Chat Window */}
      <section
        id="rabbit-assistant-panel"
        role="dialog"
        aria-label="Rabbit Assistant"
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`mb-3 flex h-[min(600px,calc(100dvh-110px))] w-[calc(100vw-2rem)] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-[opacity,transform,translate,scale] duration-300 ease-in-out motion-reduce:transition-none sm:w-97.5 ${
          isOpen
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-4 scale-95 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 bg-black px-4 py-4 text-white">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15">
            <HiOutlineSparkles className="h-6 w-6" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">Rabbit Assistant</h2>

            <p className="text-xs text-gray-300">
              Find your style. Shop smarter.
            </p>
          </div>

          <button
            type="button"
            onClick={resetChat}
            title="Start a new conversation"
            aria-label="Start a new conversation"
            className="cursor-pointer rounded-full p-2 transition hover:bg-white/15"
          >
            <HiOutlineArrowPath className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={closeChat}
            aria-label="Close Rabbit Assistant"
            className="cursor-pointer rounded-full p-2 transition hover:bg-white/15"
          >
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div
          ref={messagesContainerRef}
          role="log"
          aria-live="polite"
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-gray-50 p-4"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex flex-col ${
                message.role === "user" ? "items-end" : "items-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-500">
                  <HiOutlineSparkles className="h-4 w-4" />
                  Rabbit
                </div>
              )}

              <div
                className={`max-w-[90%] whitespace-pre-wrap wrap-break-word px-4 py-3 text-sm leading-relaxed ${
                  message.role === "user"
                    ? "rounded-2xl rounded-br-sm bg-black text-white"
                    : message.isError
                      ? "rounded-2xl rounded-bl-sm border border-red-100 bg-red-50 text-red-700"
                      : "rounded-2xl rounded-bl-sm border border-gray-100 bg-white text-gray-800 shadow-sm"
                }`}
              >
                {message.text}
              </div>

              {/* Recommended Products */}
              {message.products?.length > 0 && (
                <div className="mt-3 w-full space-y-2">
                  {message.products.map((product) => (
                    <Link
                      key={product._id}
                      to={`/product/${product._id}`}
                      onClick={closeChat}
                      className="group flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5 text-black transition hover:border-black hover:shadow-sm"
                    >
                      <img
                        src={product.image || "/product-placeholder.svg"}
                        alt={product.name}
                        loading="lazy"
                        onError={(event) => {
                          const image = event.currentTarget;

                          if (image.dataset.fallback !== "true") {
                            image.dataset.fallback = "true";
                            image.src = "/product-placeholder.svg";
                          }
                        }}
                        className="h-20 w-16 shrink-0 rounded-lg bg-gray-100 object-cover"
                      />

                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 text-sm font-medium">
                          {product.name}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">
                            {formatPrice(product.price)}
                          </span>

                          {product.originalPrice > product.price && (
                            <span className="text-xs text-gray-400 line-through">
                              {formatPrice(product.originalPrice)}
                            </span>
                          )}
                        </div>

                        <span className="mt-1 block text-xs text-gray-500">
                          View product
                        </span>
                      </div>

                      <HiOutlineArrowUpRight className="h-4 w-4 shrink-0 text-gray-400 group-hover:text-black" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Quick Suggestions */}
          {messages.length === 1 && !isLoading && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">
                Not sure where to start?
              </p>

              {suggestions.map((suggestion) => {
                const Icon = suggestion.icon;

                return (
                  <button
                    key={suggestion.label}
                    type="button"
                    onClick={() => sendMessage(suggestion.message)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-3 text-left text-sm text-gray-700 transition hover:border-black hover:text-black"
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {suggestion.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Typing Indicator */}
          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-gray-100 bg-white px-4 py-4 shadow-sm">
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.3s] motion-reduce:animate-none" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.15s] motion-reduce:animate-none" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-400 motion-reduce:animate-none" />
              </div>

              <span className="text-xs text-gray-500">
                Rabbit is thinking...
              </span>
            </div>
          )}
        </div>

        {/* Message Input */}
        <div className="shrink-0 border-t border-gray-200 bg-white p-3">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-xl border border-gray-300 p-1.5 transition focus-within:border-black"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={1000}
              placeholder="Tell me what you're looking for..."
              aria-label="Message Rabbit Assistant"
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base text-black outline-none placeholder:text-gray-400 sm:text-sm"
            />

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-black text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              <HiOutlinePaperAirplane className="h-5 w-5" />
            </button>
          </form>

          <p className="mt-2 text-center text-[10px] text-gray-500">
            Your style. Your taste. Your Rabbit.
          </p>

          <p className="mt-0.5 text-center text-[10px] text-gray-400">
            AI responses may contain mistakes.
          </p>
        </div>
      </section>

      {/* Floating Chat Button */}
      <div className="flex justify-end">
        <button
          ref={toggleButtonRef}
          type="button"
          onClick={() => {
            if (isOpen) {
              closeChat();
            } else {
              setIsOpen(true);
            }
          }}
          aria-label={
            isOpen ? "Close Rabbit Assistant" : "Open Rabbit Assistant"
          }
          aria-expanded={isOpen}
          aria-controls="rabbit-assistant-panel"
          title="Rabbit Assistant"
          className="pointer-events-auto relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-black text-white shadow-xl transition duration-200 hover:scale-105 hover:bg-gray-800 active:scale-95 sm:h-16 sm:w-16"
        >
          <HiOutlineChatBubbleLeftRight
            aria-hidden="true"
            className={`absolute h-7 w-7 transition-all duration-300 ease-in-out motion-reduce:transition-none ${
              isOpen
                ? "-rotate-90 scale-50 opacity-0"
                : "rotate-0 scale-100 opacity-100"
            }`}
          />

          <HiOutlineXMark
            aria-hidden="true"
            className={`absolute h-7 w-7 transition-all duration-300 ease-in-out motion-reduce:transition-none ${
              isOpen
                ? "rotate-0 scale-100 opacity-100"
                : "rotate-90 scale-50 opacity-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
};

export default AIChatbot;
