import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import whiteBirchLogo from "../assets/white-birch-logo.png";

function isPathActive(pathname: string, to: string) {
  // exact for home
  if (to === "/") return pathname === "/";

  // exact match OR sub-routes (e.g. /ingredients/123)
  return pathname === to || pathname.startsWith(to + "/");
}

function NavLink({ to, label }: { to: string; label: string }) {
  const { pathname } = useLocation();
  const active = isPathActive(pathname, to);

  return (
    <Link
      to={to}
      className={
        "rounded-lg px-3 py-2 text-sm font-medium transition " +
        (active
          ? "bg-slate-900 text-white"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900")
      }
    >
      {label}
    </Link>
  );
}

export default function Layout() {
  const { auth, logout } = useAuth();
  const authed = auth.status === "authed";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="w-full flex-1">
        <div className="mx-auto w-full max-w-5xl px-8 py-8">
          <header className="flex items-center justify-between">
            <h1 className="m-0 text-2xl font-semibold tracking-tight">RazorDecipher</h1>

            <nav className="flex items-center gap-2">
              <NavLink to="/" label="Home" />

              {!authed && <NavLink to="/login" label="Login" />}

              {authed && (
                <>
                  <NavLink to="/purchases" label="Purchases" />
                  <NavLink to="/ingredients" label="Ingredients" />
                  <NavLink to="/recipes" label="Recipes" />
                  <div className="mx-2 h-5 w-px bg-slate-300/60" />
                  <NavLink to="/account" label="Account" />

                  <button
                    type="button"
                    onClick={logout}
                    className="
                      cursor-pointer
                      rounded-lg px-3 py-2 text-sm font-medium
                      text-slate-600
                      transition
                      hover:bg-rose-50 hover:text-rose-700
                      focus:outline-none focus:ring-2 focus:ring-rose-200
                    "
                  >
                    Logout
                  </button>
                </>
              )}
            </nav>
          </header>

          <div className="my-6 h-px bg-slate-200" />

          <main className="w-full">
            <Outlet />
          </main>
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-8 py-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-slate-500">
          <div>© {new Date().getFullYear()} RazorDecipher</div>

          <a
            href="https://www.whitebirchhq.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition"
          >
            <img src={whiteBirchLogo} alt="White Birch Ventures" className="h-12 w-auto opacity-80" />
            <span className="font-medium">Powered by White Birch Ventures</span>
          </a>
        </div>
      </footer>
    </div>
  );
}