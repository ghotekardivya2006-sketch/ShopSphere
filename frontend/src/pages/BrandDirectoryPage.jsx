import AnnouncementBar from '../components/AnnouncementBar.jsx'
import BrandShowcase from '../components/BrandShowcase.jsx'
import Footer from '../components/Footer.jsx'
import Navbar from '../components/Navbar.jsx'
import { useStore } from '../context/useStore.js'

function BrandDirectoryPage() {
  const { brandDirectory } = useStore()

  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main>
        <BrandShowcase brands={brandDirectory} />
      </main>
      <Footer />
    </>
  )
}

export default BrandDirectoryPage
