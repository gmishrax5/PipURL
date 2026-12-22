import { Outlet } from '@tanstack/react-router'
import Navbar from './components/Navbar.jsx'

// Root layout rendered by rootRoute.
// Uses flex-col + flex-1 on <main> so pages fill the viewport below Navbar without vertical overflow.
function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-100 text-gray-900">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

export default RootLayout
