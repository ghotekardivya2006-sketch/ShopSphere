import { allProducts, categories as categoryPresentation } from './storeData.js'

const categorySeeds = [
  {
    name: 'Electronics',
    brands: ['Samsung', 'Sony', 'HP', 'Dell', 'Lenovo', 'Apple', 'boAt', 'JBL', 'Philips', 'LG'],
    items: ['Wireless headphones', 'Bluetooth speaker', 'Smartphone', 'Laptop', 'Tablet', 'Webcam', 'Keyboard', 'Power bank', 'USB-C charger', 'Monitor'],
    prices: [799, 1199, 14999, 42999, 21999, 1899, 1299, 1099, 899, 12499],
  },
  {
    name: 'Fashion',
    brands: ['Levi\'s', 'Nike', 'Adidas', 'Puma', 'Van Heusen', 'Roadster', 'H&M', 'Allen Solly', 'Zara', 'U.S. Polo Assn.'],
    items: ['Cotton T-shirt', 'Casual shirt', 'Straight-fit jeans', 'Everyday kurta', 'Lightweight jacket', 'Comfort trousers', 'Summer dress', 'Classic polo shirt', 'Daily-wear hoodie', 'Relaxed-fit chinos'],
    prices: [499, 899, 1799, 799, 1999, 1299, 1499, 899, 1599, 1399],
  },
  {
    name: 'Beauty and Skincare',
    brands: ['Lakmé', 'Maybelline', 'L\'Oréal', 'Nivea', 'Minimalist', 'Plum', 'Cetaphil', 'Neutrogena', 'The Derma Co', 'Mamaearth'],
    items: ['Daily face moisturiser', 'Gentle face wash', 'SPF 50 sunscreen', 'Hydrating serum', 'Lip colour', 'Micellar cleansing water', 'Night cream', 'Body lotion', 'Clay face mask', 'Vitamin C serum'],
    prices: [249, 299, 499, 599, 399, 349, 549, 299, 399, 599],
  },
  {
    name: 'Footwear',
    brands: ['Nike', 'Adidas', 'Puma', 'Skechers', 'Campus', 'Reebok', 'Bata', 'New Balance', 'ASICS', 'Crocs'],
    items: ['Running shoes', 'Everyday sneakers', 'Walking shoes', 'Training shoes', 'Casual slip-ons', 'Canvas shoes', 'Comfort sandals', 'Sports slides', 'Walking sandals', 'Court shoes'],
    prices: [2499, 1999, 1599, 2999, 999, 2299, 799, 3499, 2799, 1499],
  },
  {
    name: 'Watches',
    brands: ['Fastrack', 'Casio', 'Titan', 'Fossil', 'Timex', 'Sonata', 'Noise', 'boAt', 'Fire-Boltt', 'Seiko'],
    items: ['Analog wristwatch', 'Digital sports watch', 'Minimal dial watch', 'Everyday quartz watch', 'Chronograph-style watch', 'Classic leather-strap watch', 'Metal-strap watch', 'Smartwatch', 'Fitness smartwatch', 'Kids digital watch'],
    prices: [1495, 1295, 2495, 6995, 1995, 995, 1795, 1999, 2499, 8995],
  },
  {
    name: 'Home Appliances',
    brands: ['LG', 'Samsung', 'Philips', 'Prestige', 'Bajaj', 'Havells', 'Whirlpool', 'Crompton', 'Panasonic', 'Bosch'],
    items: ['Mixer grinder', 'Electric kettle', 'Table fan', 'Steam iron', 'Room heater', 'Air fryer', 'Induction cooktop', 'Hand blender', 'Toaster', 'Vacuum cleaner'],
    prices: [2499, 999, 1799, 1299, 2199, 4999, 1899, 1199, 1499, 5999],
  },
  {
    name: 'Home and Kitchen',
    brands: ['Milton', 'Prestige', 'Wonderchef', 'Cello', 'Borosil', 'IKEA', 'Home Centre', 'Pigeon', 'Signoraware', 'Tupperware'],
    items: ['Insulated water bottle', 'Stainless-steel lunch box', 'Non-stick frying pan', 'Glass storage jars', 'Ceramic dinner set', 'Cotton bedsheet set', 'Kitchen knife set', 'Food storage containers', 'Cotton bath towel set', 'Reusable food flask'],
    prices: [399, 699, 899, 499, 1299, 1499, 799, 599, 499, 799],
  },
  {
    name: 'Accessories',
    brands: ['Fastrack', 'Daily Objects', 'Titan', 'Wildcraft', 'Hidesign', 'Lavie', 'Accessorize', 'Safari', 'Lino Perros', 'Puma'],
    items: ['Polarised sunglasses', 'Everyday wallet', 'Leather belt', 'Minimal jewellery set', 'Blue-light glasses', 'Travel organiser', 'Card holder', 'Scarf', 'Compact umbrella', 'Baseball cap'],
    prices: [999, 799, 699, 599, 899, 499, 399, 499, 599, 499],
  },
  {
    name: 'Personal Care',
    brands: ['Philips', 'Nivea', 'Gillette', 'Oral-B', 'Braun', 'Dove', 'Himalaya', 'Beardo', 'Pears', 'Sensodyne'],
    items: ['Electric trimmer', 'Rechargeable toothbrush', 'Daily deodorant', 'Hair dryer', 'Shaving kit', 'Body wash', 'Face grooming kit', 'Hand cream', 'Electric shaver', 'Travel care set'],
    prices: [1499, 899, 249, 1299, 1999, 299, 699, 199, 1799, 499],
  },
  {
    name: 'Sports and Fitness',
    brands: ['Nike', 'Adidas', 'Puma', 'Decathlon', 'Boldfit', 'Nivia', 'Yonex', 'HRX', 'Cultsport', 'Strauss'],
    items: ['Yoga mat', 'Resistance band set', 'Training gloves', 'Skipping rope', 'Football', 'Adjustable dumbbell', 'Gym duffel bag', 'Running belt', 'Cricket practice ball', 'Foam roller'],
    prices: [999, 499, 599, 299, 399, 1999, 1299, 499, 399, 899],
  },
  {
    name: 'Bags and Luggage',
    brands: ['Wildcraft', 'Safari', 'American Tourister', 'Skybags', 'Lavie', 'Puma', 'Adidas', 'Fastrack', 'Mokobara', 'Uppercase'],
    items: ['Everyday backpack', 'Cabin trolley bag', 'Laptop backpack', 'Travel duffel bag', 'Compact sling bag', 'Weekender bag', 'School backpack', 'Crossbody bag', 'Packing cube set', 'Laptop sleeve'],
    prices: [1299, 2499, 1799, 1499, 999, 1199, 899, 799, 499, 699],
  },
  {
    name: 'Books and Stationery',
    brands: ['Classmate', 'Parker', 'Faber-Castell', 'Navneet', 'Camel', 'Pilot', 'Paperkraft', 'Reynolds', 'Oxford', 'Maped'],
    items: ['Ruled notebook set', 'Ballpoint pen set', 'Colour pencil set', 'Hardcover journal', 'Sketchbook', 'Desk organiser', 'Geometry box', 'Sticky note set', 'Fountain pen', 'Drawing paper pad'],
    prices: [199, 249, 299, 179, 249, 399, 149, 99, 599, 199],
  },
]

const featuredBrands = [
  'Apple', 'Samsung', 'Sony', 'HP', 'Dell', 'Lenovo', 'Nike', 'Adidas', 'Puma',
  'Levi\'s', 'Lakmé', 'Maybelline', 'L\'Oréal', 'Nivea', 'boAt', 'JBL', 'LG', 'Philips', 'Fastrack',
]

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function brandSlug(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function toStoreProduct(product, index) {
  const discount = product.originalPrice > 0
    ? Math.max(0, Math.round((product.originalPrice - product.sellingPrice) / product.originalPrice * 100))
    : 0
  return {
    id: product.productId,
    productId: product.productId,
    name: product.name,
    brand: product.brand,
    brandName: product.brand,
    brandId: brandSlug(product.brand),
    category: product.category,
    description: product.description,
    images: product.images,
    image: product.images[0],
    originalPriceInRupees: product.originalPrice,
    priceInRupees: product.sellingPrice,
    discount,
    rating: product.rating,
    reviews: product.reviewCount,
    inStock: product.stock > 0,
    stock: product.stock,
    sizes: product.sizes,
    colours: product.colours,
    specifications: product.specifications,
    tags: product.tags,
    sampleListing: true,
    popularity: 0,
    purchases: 0,
    arrivalOrder: index,
    label: 'Demo catalogue',
  }
}

const generatedProducts = categorySeeds.flatMap((category, categoryIndex) => {
  const image = categoryPresentation.find((item) => item.name === category.name)?.image
  return category.items.map((name, index) => {
    const brand = category.brands[index]
    return {
      productId: `sample-${slug(category.name)}-${slug(name)}`,
      name,
      brand,
      category: category.name,
      description: `Sample marketplace listing for a ${brand} ${name.toLowerCase()}. Verify exact model, specifications, seller authorization, warranty terms, and current price before offering this item for sale.`,
      images: [image],
      originalPrice: category.prices[index],
      sellingPrice: category.prices[index],
      rating: 0,
      reviewCount: 0,
      stock: 20,
      sizes: category.name === 'Fashion' || category.name === 'Footwear' ? ['S', 'M', 'L', 'XL'] : [],
      colours: ['Black', 'White'],
      specifications: { listingType: 'Sample catalogue entry', sample: true },
      tags: [category.name, brand, name],
      seedGroup: categoryIndex,
    }
  })
})

const legacyProducts = allProducts.map((product) => ({
  productId: product.id,
  name: product.name,
  brand: product.brand,
  category: product.category === 'Beauty' ? 'Beauty and Skincare'
    : product.category === 'Sports' ? 'Sports and Fitness'
      : product.category === 'Home & Living' ? 'Home and Kitchen'
        : product.category,
  description: `Legacy ShopSphere sample listing for ${product.name}. Verify exact model, seller authorization, warranty terms, and current price before offering this item for sale.`,
  images: [product.image],
  originalPrice: product.priceInRupees,
  sellingPrice: product.priceInRupees,
  rating: 0,
  reviewCount: 0,
  stock: product.inStock ? 20 : 0,
  sizes: [],
  colours: [],
  specifications: { listingType: 'Legacy sample listing', sample: true },
  tags: [product.brand, product.category, product.name],
}))

export const demoProducts = [...legacyProducts, ...generatedProducts.map(toStoreProduct)]
  .map((product, index) => product.id ? product : toStoreProduct(product, index))

const countsByCategory = new Map()
const countsByBrand = new Map()
for (const product of demoProducts) {
  countsByCategory.set(product.category, (countsByCategory.get(product.category) || 0) + 1)
  countsByBrand.set(product.brand, (countsByBrand.get(product.brand) || 0) + 1)
}

export const demoCategories = categoryPresentation.map((category) => ({
  ...category,
  count: countsByCategory.get(category.name) || 0,
}))

export const demoBrands = [...countsByBrand.keys()].sort((first, second) => first.localeCompare(second))

export const demoBrandDirectory = demoBrands
  .map((name) => ({
    brandId: brandSlug(name),
    name,
    logoUrl: '',
    count: countsByBrand.get(name) || 0,
    featured: featuredBrands.includes(name),
  }))
  .sort((first, second) => Number(second.featured) - Number(first.featured)
    || second.count - first.count || first.name.localeCompare(second.name))
