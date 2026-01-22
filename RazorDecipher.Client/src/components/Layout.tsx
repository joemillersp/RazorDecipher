import { Link, Outlet, useLocation } from "react-router-dom";

function NavLink({
  to,
  label,
}: {
  to: string;
  label: string;
}) {
  const { pathname } = useLocation();
  const active = pathname === to;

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
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-8 py-8">
        <header className="flex items-center justify-between">
          <h1 className="m-0 text-2xl font-semibold tracking-tight">
            RazorDecipher
          </h1>

          <nav className="flex gap-2">
            <NavLink to="/" label="Home" />
            <NavLink to="/recipes" label="Recipes" />
            <NavLink to="/ingredients" label="Ingredients" />
          </nav>
        </header>

        <div className="my-6 h-px bg-slate-200" />

        <Outlet />
      </div>
    </div>
  );
}
