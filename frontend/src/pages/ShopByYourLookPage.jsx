import { useEffect, useState } from 'react'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { colourProfiles, getStyleMatches } from '../data/customerIntelligence.js'
import './IntelligencePages.css'

const maximumImageSize = 5 * 1024 * 1024
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp']

function ProductMatches({ title, products, wishlist, onAddToCart, onToggleWishlist }) {
  if (!products.length) return <p className="intelligence-note">No matching sample products yet. Try another colour choice.</p>

  return (
    <div className="style-match-group">
      <h3>{title}</h3>
      <div className="intelligence-product-grid">
        {products.slice(0, 4).map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            isWishlisted={wishlist.includes(product.id)}
            onToggleWishlist={onToggleWishlist}
            onAddToCart={onAddToCart}
            showBrand
            currency="INR"
            price={product.priceInRupees}
            originalPrice={product.originalPriceInRupees}
            addButtonLabel="Add to cart"
          />
        ))}
      </div>
    </div>
  )
}

function ShopByYourLookPage() {
  const { products, wishlist, addToCart, toggleWishlist } = useStore()
  const [consent, setConsent] = useState(false)
  const [portrait, setPortrait] = useState(null)
  const [hairPhoto, setHairPhoto] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [undertone, setUndertone] = useState('neutral')
  const [hairColour, setHairColour] = useState('brown')
  const [clothingColour, setClothingColour] = useState('black')

  useEffect(() => () => {
    if (portrait) URL.revokeObjectURL(portrait.url)
    if (hairPhoto) URL.revokeObjectURL(hairPhoto.url)
  }, [portrait, hairPhoto])

  const acceptImage = (event, setImage) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    setUploadError('')

    if (!file) return
    if (!consent) {
      setUploadError('Please confirm the image privacy notice before selecting a photo.')
      return
    }
    if (!allowedImageTypes.includes(file.type) || file.size > maximumImageSize) {
      setUploadError('Choose a JPG, PNG, or WebP image up to 5 MB.')
      return
    }

    setImage({ name: file.name, url: URL.createObjectURL(file) })
  }

  const clearImage = (setImage) => setImage(null)
  const beautyMatches = getStyleMatches({ undertone, products })
    .filter((product) => ['Beauty', 'Beauty and Skincare'].includes(product.category) && !product.name.toLowerCase().includes('hair'))
  const hairMatches = products.filter((product) => product.category === 'Personal Care' && product.name.toLowerCase().includes('hair')
    && product.inStock
    && ((product.colours || colourProfiles[product.id] || []).map((colour) => colour.toLowerCase()).includes(hairColour) || (colourProfiles[product.id] || []).includes('all')))
  const fashionMatches = products.filter((product) => (
    product.category === 'Fashion' || product.category === 'Accessories'
  ) && product.inStock && (product.colours || colourProfiles[product.id] || []).some((colour) => colour.toLowerCase() === clothingColour))

  return (
    <section className="commerce-page-section intelligence-page style-page">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">YOUR STYLE, YOUR CHOICES</p><h1>Shop by your look</h1><p>A manual style assistant powered by ShopSphere’s sample catalogue—not automated image analysis.</p></div>
        </div>
        <div className="intelligence-sample-banner"><i className="bi bi-shield-check" aria-hidden="true" /><span><strong>Privacy first.</strong> No image-analysis model or API is configured. Photos are previewed locally in this tab, never uploaded or saved. Recommendations use only the colour choices you make below. We do not infer identity, race, ethnicity, or personal characteristics.</span></div>

        <section className="style-panel" aria-labelledby="look-upload-heading">
          <div className="style-panel-heading"><span>01</span><div><h2 id="look-upload-heading">Upload your picture</h2><p>Optional preview. It is not analyzed or sent to a service.</p></div></div>
          <label className="image-consent">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>I consent to a temporary, local-only preview of a photo I choose. I understand it is not analyzed or stored.</span>
          </label>
          <div className="image-upload-grid">
            {[['portrait', 'Style photo', portrait, setPortrait], ['hair', 'Hair photo', hairPhoto, setHairPhoto]].map(([key, label, image, setImage]) => (
              <div className="image-upload-card" key={key}>
                <label htmlFor={`${key}-upload`}>{label}</label>
                <input id={`${key}-upload`} type="file" accept="image/jpeg,image/png,image/webp" disabled={!consent} onChange={(event) => acceptImage(event, setImage)} />
                {image && <div className="image-preview"><img src={image.url} alt={`${label} preview`} /><span>{image.name}</span><button type="button" onClick={() => clearImage(setImage)}>Delete photo</button></div>}
              </div>
            ))}
          </div>
          {uploadError && <p className="form-feedback is-error" role="alert">{uploadError}</p>}
          <p className="intelligence-note">Selecting a photo only creates an in-memory preview URL. Clear it below or leave this page to remove the preview.</p>
          <div className="manual-choice-grid style-clothing-choice">
            <label>Preferred clothing and accessory colour
              <select value={clothingColour} onChange={(event) => setClothingColour(event.target.value)}>
                <option value="black">Black</option><option value="white">White</option><option value="red">Red</option><option value="brown">Brown</option><option value="tan">Tan</option><option value="silver">Silver</option>
              </select>
            </label>
          </div>
          <ProductMatches title="Clothing and accessory matches" products={fashionMatches} wishlist={wishlist} onAddToCart={addToCart} onToggleWishlist={toggleWishlist} />
        </section>

        <section className="style-panel" aria-labelledby="skin-match-heading">
          <div className="style-panel-heading"><span>02</span><div><h2 id="skin-match-heading">Skin tone and colour matching</h2><p>Self-select; nothing is inferred from your photo.</p></div></div>
          <div className="manual-choice-grid">
            <label>Undertone
              <select value={undertone} onChange={(event) => setUndertone(event.target.value)}>
                <option value="warm">Warm</option><option value="neutral">Neutral</option><option value="cool">Cool</option>
              </select>
            </label>
          </div>
          <p className="intelligence-note">You selected a {undertone} undertone. These are personal selections, not a skin assessment.</p>
          <ProductMatches title="Makeup and beauty matches" products={beautyMatches} wishlist={wishlist} onAddToCart={addToCart} onToggleWishlist={toggleWishlist} />
        </section>

        <section className="style-panel" aria-labelledby="hair-match-heading">
          <div className="style-panel-heading"><span>03</span><div><h2 id="hair-match-heading">Hair colour matching</h2><p>Select a current hair colour to see compatible sample hair-care products.</p></div></div>
          <div className="manual-choice-grid">
            <label>Current hair colour
              <select value={hairColour} onChange={(event) => setHairColour(event.target.value)}>
                <option value="black">Black</option><option value="brown">Brown</option><option value="auburn">Auburn</option>
              </select>
            </label>
          </div>
          <ProductMatches title="Hair care and colour matches" products={hairMatches} wishlist={wishlist} onAddToCart={addToCart} onToggleWishlist={toggleWishlist} />
        </section>

      </div>
    </section>
  )
}

export default ShopByYourLookPage
