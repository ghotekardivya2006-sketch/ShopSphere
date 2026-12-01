export function getMembershipLevel(lifetimePoints) {
  if (lifetimePoints >= 1500) return 'Platinum'
  if (lifetimePoints >= 500) return 'Gold'
  return 'Silver'
}
