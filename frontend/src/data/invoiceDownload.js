function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

export function downloadInvoice(order) {
  const rows = (order.items || []).map((item) => `
    <tr>
      <td>${escapeHtml(item.name)}</td>
      <td>${escapeHtml(item.quantity)}</td>
      <td>${escapeHtml(item.priceInRupees)}</td>
      <td>${escapeHtml(item.priceInRupees * item.quantity)}</td>
    </tr>`).join('')
  const paymentMethod = order.isLocalDemo
    ? 'Demo order — saved in this browser only'
    : order.paymentMethod === 'cod'
    ? 'Cash on Delivery'
    : order.paymentMethod === 'demo_online'
      ? 'Online Payment (Demo)'
      : 'Legacy payment method'
  const html = `<!doctype html>
    <html lang="en"><head><meta charset="utf-8"><title>ShopSphere invoice ${escapeHtml(order.id)}</title>
    <style>body{font:15px Arial,sans-serif;max-width:760px;margin:40px auto;color:#302840}header{border-bottom:2px solid #684bb1;padding-bottom:16px}h1{color:#684bb1}table{width:100%;border-collapse:collapse;margin:24px 0}th,td{text-align:left;padding:10px;border-bottom:1px solid #ddd}footer{margin-top:32px;color:#686170}</style>
    </head><body><header><h1>ShopSphere</h1><p>Order invoice · ${escapeHtml(order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : '')}</p></header>
    <h2>Order ${escapeHtml(order.id)}</h2><p>Payment method: ${escapeHtml(paymentMethod)} · Status: ${escapeHtml(order.paymentStatus)}</p>
    <p>Customer: ${escapeHtml(order.customer?.name)} · ${escapeHtml(order.customer?.email)}</p>
    <p>Delivery address: ${escapeHtml(order.customer?.address)}</p>
    <table><thead><tr><th>Product</th><th>Qty</th><th>Unit price (INR)</th><th>Line total (INR)</th></tr></thead><tbody>${rows}</tbody></table>
    <p>Subtotal: ₹${escapeHtml(order.subtotal)}</p>
    <p>Discount: ₹${escapeHtml(order.discount ?? ((order.productDiscount || 0) + (order.couponDiscount || 0) + (order.pointsRedeemed || 0)))}</p>
    <p>Delivery charges: ₹${escapeHtml(order.deliveryCharges || 0)}</p>
    <h2>Total: ₹${escapeHtml(order.total)}</h2>
    <footer>${order.isLocalDemo ? 'Local demonstration only. This order was not sent to ShopSphere or MongoDB, and no payment was processed.' : order.paymentMethod === 'demo_online' ? 'Simulated payment only. No real money was transferred.' : order.paymentMethod === 'cod' ? 'Cash on Delivery. Amount is due on delivery.' : 'Historical order invoice.'}</footer>
    </body></html>`
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `shopsphere-invoice-${String(order.id).replace(/[^a-zA-Z0-9_-]/g, '')}.html`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
