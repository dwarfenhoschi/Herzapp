import { NavLink, Outlet } from 'react-router-dom'

const TABS = [
  { to: '/kueche', label: '📖 Rezepte', end: true },
  { to: '/kueche/plan', label: '🗓️ Wochenplan', end: false },
  { to: '/kueche/einkauf', label: '🛒 Einkauf', end: false },
]

export default function KitchenLayout() {
  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 bg-white/70 p-1 rounded-2xl sticky top-0 z-10 backdrop-blur">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end}
            className={({ isActive }) => `rounded-xl py-2 text-sm font-medium text-center transition ${isActive ? 'bg-rose-500 text-white shadow' : 'text-rose-800'}`}>
            {t.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  )
}
