import { Brain, Compass, FlaskConical, Home, LineChart, Scale } from "lucide-react";
import { NavLink } from "react-router-dom";

const tabs = [
  { name: "Home", path: "/", icon: Home, end: true },
  { name: "Stocks", path: "/stocks", icon: LineChart },
  { name: "Explore", path: "/explore", icon: Compass },
  { name: "Insights", path: "/intelligence", icon: Brain },
  { name: "Compare", path: "/compare", icon: Scale },
  { name: "What-If", path: "/simulator", icon: FlaskConical },
  { name: "Time Machine", path: "/time-machine", icon: FlaskConical },
];

/** Bottom navigation for phones (the top nav is hidden on small screens). */
export default function MobileTabBar() {
  return (
    <nav className="tabbar fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 px-1 pb-[env(safe-area-inset-bottom)] dark:border-slate-800 md:hidden">
      <ul className="mx-auto flex max-w-xl justify-between">
        {tabs.map(({ name, path, icon: Icon, end }) => (
          <li key={path} className="flex-1">
            <NavLink
              to={path}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                  isActive ? "text-indigo-600 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-7 w-10 items-center justify-center rounded-full transition ${isActive ? "tab-active" : ""}`}>
                    <Icon size={18} />
                  </span>
                  {name}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
