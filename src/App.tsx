import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { ProfilesProvider } from './lib/profiles'
import Home from './pages/Home'
import Lists from './pages/Lists'
import Settings from './pages/Settings'
import Login from './pages/Login'
import KitchenLayout from './pages/kitchen/KitchenLayout'
import MealPlan from './pages/kitchen/MealPlan'
import RecipeDetail from './pages/kitchen/RecipeDetail'
import RecipeEdit from './pages/kitchen/RecipeEdit'
import Recipes from './pages/kitchen/Recipes'
import Shopping from './pages/kitchen/Shopping'
import RadarOverview from './pages/radar/RadarOverview'
import RadarSession from './pages/radar/RadarSession'
import RadarTopics from './pages/radar/RadarTopics'
import Categories from './pages/cheat/Categories'
import CategoryView from './pages/cheat/CategoryView'
import ToolView from './pages/cheat/ToolView'

const TABS = [
  { to: '/', emoji: '💞', label: 'Wir' },
  { to: '/kueche', emoji: '🍝', label: 'Küche' },
  { to: '/listen', emoji: '📝', label: 'Listen' },
  { to: '/radar', emoji: '📡', label: 'RADAR' },
  { to: '/spickzettel', emoji: '🧰', label: 'Spickzettel' },
]

function Shell() {
  const { session, loading } = useAuth()
  if (loading) return <div className="h-full flex items-center justify-center text-6xl animate-pulse">💗</div>
  if (!session) return <Login />

  return (
    <ProfilesProvider>
    <div className="h-full flex flex-col">
      <header className="flex justify-end p-3">
        <NavLink to="/einstellungen" className="text-xl" aria-label="Einstellungen">⚙️</NavLink>
      </header>
      <main className="flex-1 overflow-y-auto pb-24">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/einstellungen" element={<Settings />} />
          <Route path="/kueche" element={<KitchenLayout />}>
            <Route index element={<Recipes />} />
            <Route path="neu" element={<RecipeEdit />} />
            <Route path="rezept/:id" element={<RecipeDetail />} />
            <Route path="rezept/:id/bearbeiten" element={<RecipeEdit />} />
            <Route path="plan" element={<MealPlan />} />
            <Route path="einkauf" element={<Shopping />} />
          </Route>
          <Route path="/listen" element={<Lists />} />
          <Route path="/radar" element={<RadarOverview />} />
          <Route path="/radar/themen" element={<RadarTopics />} />
          <Route path="/radar/:id" element={<RadarSession />} />
          <Route path="/spickzettel" element={<Categories />} />
          <Route path="/spickzettel/:id" element={<CategoryView />} />
          <Route path="/spickzettel/werkzeug/:id" element={<ToolView />} />
        </Routes>
      </main>
      <nav className="fixed bottom-0 inset-x-0 bg-white/90 backdrop-blur border-t border-rose-100 flex justify-around pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}
            className={({ isActive }) => `flex flex-col items-center py-2 px-1 text-xs ${isActive ? 'text-rose-600 font-semibold' : 'text-rose-900/50'}`}>
            <span className="text-2xl">{t.emoji}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
    </ProfilesProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AuthProvider>
  )
}
