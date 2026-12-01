function invalid(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

export function resolveOrderCustomerSnapshot(account, deliveryDetails = {}) {
  const name = typeof account?.name === 'string' ? account.name.trim() : ''
  const email = typeof account?.email === 'string' ? account.email.trim().toLowerCase() : ''
  const phone = typeof deliveryDetails.phone === 'string' ? deliveryDetails.phone.trim() : ''
  const address = typeof deliveryDetails.address === 'string' ? deliveryDetails.address.trim() : ''
  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw invalid('Your account profile must contain a valid name and email before checkout.')
  }
  if (phone.length < 8 || phone.length > 18 || address.length < 8 || address.length > 500) {
    throw invalid('Enter a valid phone number and delivery address.')
  }
  return { name, email, phone, address }
}
