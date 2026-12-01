import './Benefits.css'

const benefits = [
  { icon: 'bi-shield-check', title: 'Secure shopping', text: 'Your details are always in safe hands.' },
  { icon: 'bi-arrow-repeat', title: 'Easy returns', text: 'A simple, no-fuss 30-day return policy.' },
  { icon: 'bi-box-seam', title: 'Fast delivery', text: 'Good things delivered right to your door.' },
  { icon: 'bi-stars', title: 'Exclusive rewards', text: 'Little perks for being part of our circle.' },
]

function Benefits() {
  return (
    <section className="benefits-section" id="about">
      <div className="container">
        <div className="benefits-heading">
          <p className="section-eyebrow">The ShopSphere difference</p>
          <h2 className="store-section-title">Good shopping, made better.</h2>
        </div>
        <div className="benefits-grid">
          {benefits.map((benefit) => (
            <article className="benefit-item" key={benefit.title}>
              <span className="benefit-icon"><i className={`bi ${benefit.icon}`} aria-hidden="true" /></span>
              <div>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Benefits
