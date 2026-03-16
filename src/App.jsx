import { useEffect, useState } from 'react'
import SambungKataPage from './hello-world/HelloWorld.jsx'
import './App.css'

function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname)

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname)
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const navigate = (nextPath) => {
    if (window.location.pathname === nextPath) {
      return
    }

    window.history.pushState({}, '', nextPath)
    setPathname(nextPath)
  }

  if (pathname === '/games/sambungkata') {
    return <SambungKataPage />
  }

  return (
    <main className="route-shell">
      <section className="route-card">
        <p className="route-eyebrow">Game kata interaktif</p>
        <h1>Halaman aktif ada di /games/sambungkata</h1>
        <p>
          Aplikasi ini sekarang memuat kamus dari CSV KBBI Anda dan bisa membuat
          rantai kata berdasarkan huruf akhir kata awal.
        </p>
        <button className="primary-button" onClick={() => navigate('/games/sambungkata')}>
          Buka laman sambung kata
        </button>
      </section>
    </main>
  )
}

export default App
