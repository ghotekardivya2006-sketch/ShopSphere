import './AnnouncementBar.css'

function AnnouncementBar() {
  return (
    <div className="announcement-bar">
      <span className="announcement-sparkle" aria-hidden="true">✦</span>
      Welcome to ShopSphere <span className="announcement-divider">—</span> Smart Shopping Starts Here
      <span className="announcement-sparkle" aria-hidden="true">✦</span>
    </div>
  )
}

export default AnnouncementBar
