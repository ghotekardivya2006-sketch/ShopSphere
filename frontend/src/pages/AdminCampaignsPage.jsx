import { useEffect, useState } from 'react'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

const campaignSegments = [
  ['all', 'All customers'],
  ['window_shoppers', 'Window Shoppers'],
  ['discount_lovers', 'Discount Lovers'],
  ['premium_buyers', 'Premium Buyers'],
  ['fashion_lovers', 'Fashion Lovers'],
  ['loyal_customers', 'Loyal Customers'],
  ['cart_abandoners', 'Cart Abandoners'],
]

const offerTypes = [
  ['daily_deal', 'Daily deal'],
  ['flash_sale', 'Flash sale'],
  ['first_order', 'First-time customer'],
  ['welcome_coupon', 'Welcome coupon'],
  ['referral_rewards', 'Referral rewards'],
  ['festival_sale', 'Festival sale'],
  ['free_delivery', 'Free delivery'],
  ['loyalty_rewards', 'Reward points'],
  ['wishlist_price_drop', 'Wishlist price drop'],
  ['limited_time', 'Limited-time offer'],
]

const initialForm = {
  name: '',
  offerType: 'limited_time',
  targetSegment: 'all',
  campaignType: 'discount',
  message: '',
  couponCode: '',
  discountPercent: '10',
  status: 'draft',
  startsAt: '',
  endsAt: '',
  usageLimit: '',
}

function AdminCampaignsPage() {
  const [campaigns, setCampaigns] = useState([])
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState('')

  const loadCampaigns = () => apiRequest('/api/admin/campaigns').then((data) => setCampaigns(data.campaigns))
  useEffect(() => {
    let active = true
    apiRequest('/api/admin/campaigns')
      .then((data) => { if (active) setCampaigns(data.campaigns) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const body = {
        ...form,
        discountPercent: form.campaignType === 'discount' ? Number(form.discountPercent) : 0,
        startsAt: form.startsAt || undefined,
        endsAt: editingId ? form.endsAt || null : form.endsAt || undefined,
        usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
      }
      if (editingId) {
        const editable = {
          name: body.name,
          offerType: body.offerType,
          message: body.message,
          status: body.status,
          startsAt: body.startsAt,
          endsAt: body.endsAt,
          ...(body.campaignType === 'discount' ? { discountPercent: body.discountPercent } : {}),
          usageLimit: body.usageLimit,
        }
        await apiRequest(`/api/admin/campaigns/${encodeURIComponent(editingId)}`, { method: 'PATCH', body: JSON.stringify(editable) })
      } else {
        await apiRequest('/api/admin/campaigns', { method: 'POST', body: JSON.stringify(body) })
      }
      setForm(initialForm)
      setEditingId('')
      setMessage('Offer saved. No email or message has been sent to customers.')
      await loadCampaigns()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const editCampaign = (campaign) => {
    const toLocalDateTime = (value) => value ? new Date(value).toISOString().slice(0, 16) : ''
    setEditingId(campaign._id)
    setForm({
      name: campaign.name,
      offerType: campaign.offerType || 'limited_time',
      targetSegment: campaign.targetSegment,
      campaignType: campaign.campaignType,
      message: campaign.message,
      couponCode: campaign.couponCode || '',
      discountPercent: String(campaign.discountPercent || 0),
      status: campaign.status,
      startsAt: toLocalDateTime(campaign.startsAt),
      endsAt: toLocalDateTime(campaign.endsAt),
      usageLimit: campaign.usageLimit === null || campaign.usageLimit === undefined ? '' : String(campaign.usageLimit),
    })
  }

  const toggleCampaign = async (campaign) => {
    setError('')
    setMessage('')
    try {
      await apiRequest(`/api/admin/campaigns/${encodeURIComponent(campaign._id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: campaign.status === 'active' ? 'paused' : 'active' }),
      })
      setMessage(`Offer ${campaign.status === 'active' ? 'paused' : 'activated'}.`)
      await loadCampaigns()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">PROMOTIONS</p><h1>Customer campaigns</h1><p>Create a segment-targeted campaign or coupon record. Sending is intentionally not automated.</p></div></div>
      <div className="admin-campaign-layout">
        <form className="admin-campaign-form" onSubmit={submit}>
          <h2 className="admin-section-title">{editingId ? 'Edit offer' : 'Create offer or campaign'}</h2>
          <label>Campaign name<input name="name" value={form.name} onChange={update} minLength="3" maxLength="100" required /></label>
          <label>Offer type<select name="offerType" value={form.offerType} onChange={update}>{offerTypes.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
          <label>Customer segment<select name="targetSegment" value={form.targetSegment} onChange={update}>{campaignSegments.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Campaign type<select name="campaignType" value={form.campaignType} onChange={update}><option value="discount">Discount / coupon</option><option value="loyalty">Loyalty rewards</option><option value="cart_reminder">Cart reminder</option><option value="new_product">New product announcement</option></select></label>
          <label>Internal campaign message<textarea name="message" value={form.message} onChange={update} minLength="3" maxLength="500" required placeholder="Describe the offer or planned content" /></label>
          {form.campaignType === 'discount' && <>
            <label>Coupon code<input name="couponCode" value={form.couponCode} onChange={update} maxLength="32" required disabled={Boolean(editingId)} /></label>
            <label>Discount percentage<input name="discountPercent" type="number" min="1" max="50" step="1" value={form.discountPercent} onChange={update} required /></label>
          </>}
          <label>Status<select name="status" value={form.status} onChange={update}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
          <label>Starts at<input name="startsAt" type="datetime-local" value={form.startsAt} onChange={update} /></label>
          <label>Ends at (optional)<input name="endsAt" type="datetime-local" value={form.endsAt} onChange={update} /></label>
          <label>Usage limit (optional)<input name="usageLimit" type="number" min="1" step="1" value={form.usageLimit} onChange={update} placeholder="Unlimited" /></label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {message && <p className="admin-success" role="status">{message}</p>}
          <div className="admin-inline-actions"><button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save offer changes' : 'Save offer'}</button>{editingId && <button className="admin-button secondary" type="button" onClick={() => { setEditingId(''); setForm(initialForm) }}>Cancel edit</button>}</div>
          <p className="admin-footnote">Only active, in-date discount campaigns with remaining usage can be redeemed at checkout. Marketing contact lists and customer email addresses are not sent by this dashboard. Price-drop and delivery labels do not change product prices or delivery charges automatically.</p>
        </form>
        <div>
          <h2 className="admin-section-title">Saved campaigns</h2>
          <div className="admin-campaign-list">
            {campaigns.map((campaign) => <article className="admin-campaign-card" key={campaign._id}>
              <h3>{campaign.name}</h3>
              <p>{campaign.message}</p>
              <span className="admin-tag">{campaign.status}</span><span className="admin-tag">{(campaign.offerType || 'limited_time').replaceAll('_', ' ')}</span><span className="admin-tag">{campaign.targetSegment}</span>
              {campaign.couponCode && <span className="admin-tag">{campaign.couponCode} · {campaign.discountPercent}%</span>}
              <p>Uses: {campaign.usageCount || 0}{campaign.usageLimit ? ` / ${campaign.usageLimit}` : ' · unlimited'} · Expires {campaign.endsAt ? new Date(campaign.endsAt).toLocaleString() : 'never'}</p>
              <p>Created {new Date(campaign.createdAt).toLocaleString()}</p>
              <div className="admin-inline-actions"><button className="admin-button" type="button" onClick={() => editCampaign(campaign)}>Edit</button><button className="admin-button secondary" type="button" onClick={() => toggleCampaign(campaign)}>{campaign.status === 'active' ? 'Pause' : 'Activate'}</button></div>
            </article>)}
            {campaigns.length === 0 && <p className="admin-empty">No campaigns have been created.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}

export default AdminCampaignsPage
