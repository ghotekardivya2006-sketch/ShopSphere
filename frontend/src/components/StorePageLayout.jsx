import AnnouncementBar from './AnnouncementBar.jsx'
import Footer from './Footer.jsx'
import Navbar from './Navbar.jsx'

function StorePageLayout({ children }) {
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main className="commerce-page">{children}</main>
      <Footer />
    </>
  )
}

export default StorePageLayout
