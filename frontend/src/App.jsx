import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import HomePage from "./components/HomePage";
import Footer from "./components/Footer";
import LoginModal from "./components/LoginModal";
import SupervisorV2Shell from "./components/supervisor_v2/SupervisorV2Shell";
import EmployeePortalShell from "./components/EmployeePortalShell";
import "./App.css";

export default function App() {
  const [appMode, setAppMode] = useState(() => {
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      if (p.startsWith("/supervisor") || p.startsWith("/employee")) {
        return "portal";
      }
    }
    return "website";
  });

  const [showLoginModal, setShowLoginModal] = useState(() => {
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      return p === "/login";
    }
    return false;
  });

  const [loggedInUser, setLoggedInUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("paymagic_user");
      if (savedUser) return JSON.parse(savedUser);
      return null;
    } catch {
      return null;
    }
  });

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Theme Management: Light and Dark Theme Support
  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("paymagic_theme");
      if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
      return "dark"; // Default to dark theme
    }
    return "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "light") {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    }
    localStorage.setItem("paymagic_theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  // Window scroll listener for glassmorphism navbar
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Listen for browser navigation (popstate)
  useEffect(() => {
    const onPop = () => {
      const path = window.location.pathname;
      if (path.startsWith("/supervisor") || path.startsWith("/employee")) {
        setAppMode("portal");
      } else if (path === "/login") {
        setAppMode("website");
        setShowLoginModal(true);
      } else {
        setAppMode("website");
        setShowLoginModal(false);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [loggedInUser]);

  const openLogin = () => setShowLoginModal(true);
  const closeLogin = () => {
    setShowLoginModal(false);
    if (window.location.pathname === "/login") {
      window.history.pushState(null, "", "/");
    }
  };

  const handleLoginSuccess = (user) => {
    setLoggedInUser(user);
    localStorage.setItem("paymagic_user", JSON.stringify(user));
    setShowLoginModal(false);
    setAppMode("portal");

    let targetRoute = "/employee/dashboard";
    if (user.role === "SUPERVISOR" || user.role === "SUPER_ADMIN") {
      targetRoute = "/supervisor/works";
    }
    window.history.pushState(null, "", targetRoute);
  };

  const handleLogout = () => {
    localStorage.removeItem("paymagic_user");
    localStorage.removeItem("paymagic_token");
    localStorage.removeItem("paymagic_refresh_token");
    setLoggedInUser(null);
    setAppMode("website");
    window.history.pushState(null, "", "/");
  };

  const handleBackToHome = () => {
    setAppMode("website");
    window.history.pushState(null, "", "/");
  };

  // If in portal mode and user is authenticated
  if (appMode === "portal" && loggedInUser) {
    if (loggedInUser.role === "SUPERVISOR" || loggedInUser.role === "SUPER_ADMIN") {
      return (
        <SupervisorV2Shell
          user={loggedInUser}
          onLogout={handleLogout}
          onBackToHome={handleBackToHome}
          theme={theme}
          toggleTheme={toggleTheme}
        />
      );
    }
    return (
      <EmployeePortalShell
        user={loggedInUser}
        onLogout={handleLogout}
        onBackToHome={handleBackToHome}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    );
  }

  // Public Landing Experience: Clean Home Page Only + Single Login Button
  return (
    <div className={`website theme-${theme}`} data-theme={theme}>
      {/* ── Single Login Header with Theme Toggle ── */}
      <Navbar
        scrolled={scrolled}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        loggedInUser={loggedInUser}
        setAppMode={setAppMode}
        handleLogout={handleLogout}
        openLogin={openLogin}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      {/* ── Home Page Content ── */}
      <main>
        <HomePage openLogin={openLogin} theme={theme} />
      </main>

      {/* ── Standard Regulatory Footer ── */}
      <Footer openLogin={openLogin} theme={theme} />

      {/* ── Unified Single Login Modal ── */}
      {showLoginModal && (
        <LoginModal
          showLoginModal={showLoginModal}
          closeLogin={closeLogin}
          onClose={closeLogin}
          onLoginSuccess={handleLoginSuccess}
          theme={theme}
        />
      )}
    </div>
  );
}
