import mongoose from 'mongoose'
import { config, requireServerConfiguration } from '../config/environment.js'
import { Product } from '../models/Product.js'
import { ProductReview } from '../models/ProductReview.js'
import { Brand } from '../models/Brand.js'
import { allProducts } from '../../../frontend/src/data/storeData.js'

const categories = [
  {
    name: 'Electronics',
    brand: ['Samsung', 'Sony', 'HP', 'Dell', 'Lenovo', 'Apple', 'boAt', 'JBL', 'Philips', 'LG'],
    items: ['Wireless headphones', 'Bluetooth speaker', 'Smartphone', 'Laptop', 'Tablet', 'Webcam', 'Keyboard', 'Power bank', 'USB-C charger', 'Monitor'],
    price: [799, 1199, 14999, 42999, 21999, 1899, 1299, 1099, 899, 12499],
    image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Fashion',
    brand: ['Levi\'s', 'Nike', 'Adidas', 'Puma', 'Van Heusen', 'Roadster', 'H&M', 'Allen Solly', 'Zara', 'U.S. Polo Assn.'],
    items: ['Cotton T-shirt', 'Casual shirt', 'Straight-fit jeans', 'Everyday kurta', 'Lightweight jacket', 'Comfort trousers', 'Summer dress', 'Classic polo shirt', 'Daily-wear hoodie', 'Relaxed-fit chinos'],
    price: [499, 899, 1799, 799, 1999, 1299, 1499, 899, 1599, 1399],
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Beauty and Skincare',
    brand: ['Lakmé', 'Maybelline', 'L\'Oréal', 'Nivea', 'Minimalist', 'Plum', 'Cetaphil', 'Neutrogena', 'The Derma Co', 'Mamaearth'],
    items: ['Daily face moisturiser', 'Gentle face wash', 'SPF 50 sunscreen', 'Hydrating serum', 'Lip colour', 'Micellar cleansing water', 'Night cream', 'Body lotion', 'Clay face mask', 'Vitamin C serum'],
    price: [249, 299, 499, 599, 399, 349, 549, 299, 399, 599],
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Footwear',
    brand: ['Nike', 'Adidas', 'Puma', 'Skechers', 'Campus', 'Reebok', 'Bata', 'New Balance', 'ASICS', 'Crocs'],
    items: ['Running shoes', 'Everyday sneakers', 'Walking shoes', 'Training shoes', 'Casual slip-ons', 'Canvas shoes', 'Comfort sandals', 'Sports slides', 'Walking sandals', 'Court shoes'],
    price: [2499, 1999, 1599, 2999, 999, 2299, 799, 3499, 2799, 1499],
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Watches',
    brand: ['Fastrack', 'Casio', 'Titan', 'Fossil', 'Timex', 'Sonata', 'Noise', 'boAt', 'Fire-Boltt', 'Seiko'],
    items: ['Analog wristwatch', 'Digital sports watch', 'Minimal dial watch', 'Everyday quartz watch', 'Chronograph-style watch', 'Classic leather-strap watch', 'Metal-strap watch', 'Smartwatch', 'Fitness smartwatch', 'Kids digital watch'],
    price: [1495, 1295, 2495, 6995, 1995, 995, 1795, 1999, 2499, 8995],
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Home Appliances',
    brand: ['LG', 'Samsung', 'Philips', 'Prestige', 'Bajaj', 'Havells', 'Whirlpool', 'Crompton', 'Panasonic', 'Bosch'],
    items: ['Mixer grinder', 'Electric kettle', 'Table fan', 'Steam iron', 'Room heater', 'Air fryer', 'Induction cooktop', 'Hand blender', 'Toaster', 'Vacuum cleaner'],
    price: [2499, 999, 1799, 1299, 2199, 4999, 1899, 1199, 1499, 5999],
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Home and Kitchen',
    brand: ['Milton', 'Prestige', 'Wonderchef', 'Cello', 'Borosil', 'IKEA', 'Home Centre', 'Pigeon', 'Signoraware', 'Tupperware'],
    items: ['Insulated water bottle', 'Stainless-steel lunch box', 'Non-stick frying pan', 'Glass storage jars', 'Ceramic dinner set', 'Cotton bedsheet set', 'Kitchen knife set', 'Food storage containers', 'Cotton bath towel set', 'Reusable food flask'],
    price: [399, 699, 899, 499, 1299, 1499, 799, 599, 499, 799],
    image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Accessories',
    brand: ['Fastrack', 'Daily Objects', 'Titan', 'Wildcraft', 'Hidesign', 'Lavie', 'Accessorize', 'Safari', 'Lino Perros', 'Puma'],
    items: ['Polarised sunglasses', 'Everyday wallet', 'Leather belt', 'Minimal jewellery set', 'Blue-light glasses', 'Travel organiser', 'Card holder', 'Scarf', 'Compact umbrella', 'Baseball cap'],
    price: [999, 799, 699, 599, 899, 499, 399, 499, 599, 499],
    image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Personal Care',
    brand: ['Philips', 'Nivea', 'Gillette', 'Oral-B', 'Braun', 'Dove', 'Himalaya', 'Beardo', 'Pears', 'Sensodyne'],
    items: ['Electric trimmer', 'Rechargeable toothbrush', 'Daily deodorant', 'Hair dryer', 'Shaving kit', 'Body wash', 'Face grooming kit', 'Hand cream', 'Electric shaver', 'Travel care set'],
    price: [1499, 899, 249, 1299, 1999, 299, 699, 199, 1799, 499],
    image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Sports and Fitness',
    brand: ['Nike', 'Adidas', 'Puma', 'Decathlon', 'Boldfit', 'Nivia', 'Yonex', 'HRX', 'Cultsport', 'Strauss'],
    items: ['Yoga mat', 'Resistance band set', 'Training gloves', 'Skipping rope', 'Football', 'Adjustable dumbbell', 'Gym duffel bag', 'Running belt', 'Cricket practice ball', 'Foam roller'],
    price: [999, 499, 599, 299, 399, 1999, 1299, 499, 399, 899],
    image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Bags and Luggage',
    brand: ['Wildcraft', 'Safari', 'American Tourister', 'Skybags', 'Lavie', 'Puma', 'Adidas', 'Fastrack', 'Mokobara', 'Uppercase'],
    items: ['Everyday backpack', 'Cabin trolley bag', 'Laptop backpack', 'Travel duffel bag', 'Compact sling bag', 'Weekender bag', 'School backpack', 'Crossbody bag', 'Packing cube set', 'Laptop sleeve'],
    price: [1299, 2499, 1799, 1499, 999, 1199, 899, 799, 499, 699],
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Books and Stationery',
    brand: ['Classmate', 'Parker', 'Faber-Castell', 'Navneet', 'Camel', 'Pilot', 'Paperkraft', 'Reynolds', 'Oxford', 'Maped'],
    items: ['Ruled notebook set', 'Ballpoint pen set', 'Colour pencil set', 'Hardcover journal', 'Sketchbook', 'Desk organiser', 'Geometry box', 'Sticky note set', 'Fountain pen', 'Drawing paper pad'],
    price: [199, 249, 299, 179, 249, 399, 149, 99, 599, 199],
    image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85',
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

function newSampleProducts() {
  return categories.flatMap((category, categoryIndex) => category.items.map((item, index) => {
    const brand = category.brand[index]
    return {
      productId: `sample-${slug(category.name)}-${slug(item)}`,
      name: item,
      brand,
      category: category.name,
      description: `Sample marketplace listing for a ${brand} ${item.toLowerCase()}. Verify exact model, specifications, seller authorization, warranty terms, and current price before offering this item for sale.`,
      images: [category.image],
      originalPrice: category.price[index],
      sellingPrice: category.price[index],
      rating: 0,
      reviewCount: 0,
      stock: 20,
      sizes: category.name === 'Fashion' || category.name === 'Footwear' ? ['S', 'M', 'L', 'XL'] : [],
      colours: ['Black', 'White'],
      specifications: { listingType: 'Sample catalogue entry', sample: true },
      tags: [category.name, brand, item],
      sampleListing: true,
      status: 'active',
      seedGroup: categoryIndex,
    }
  }))
}

async function seedCatalogue() {
  requireServerConfiguration()
  await mongoose.connect(config.mongoUri, { dbName: 'shopsphere' })
  const sampleProducts = newSampleProducts()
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
    sampleListing: true,
    status: 'active',
  }))
  const records = [...legacyProducts, ...sampleProducts]
  const result = await Product.bulkWrite(records.map((record) => ({
    updateOne: {
      filter: { productId: record.productId },
      update: { $setOnInsert: record },
      upsert: true,
    },
  })), { ordered: true })
  const reviewSummaries = await ProductReview.aggregate([
    { $group: { _id: '$productId', count: { $sum: 1 }, averageRating: { $avg: '$rating' } } },
  ])
  if (reviewSummaries.length) {
    await Product.bulkWrite(reviewSummaries.map((summary) => ({
      updateOne: {
        filter: { productId: summary._id },
        update: { $set: { reviewCount: summary.count, rating: Number(summary.averageRating.toFixed(2)) } },
      },
    })))
  }
  const activeCount = await Product.countDocuments({ status: 'active' })
  const savedBrandNames = await Product.distinct('brand')
  const brandNames = [...new Set([...featuredBrands, ...savedBrandNames])].sort((a, b) => a.localeCompare(b))
  const brandSeed = await Brand.bulkWrite(brandNames.map((name) => {
    const brandId = brandSlug(name)
    return {
      updateOne: {
        filter: { brandId },
        update: { $setOnInsert: { brandId, name, featured: featuredBrands.includes(name), status: 'active' } },
        upsert: true,
      },
    }
  }), { ordered: true })
  for (const name of savedBrandNames) {
    await Product.updateMany(
      { brand: name, $or: [{ brandName: { $exists: false } }, { brandId: { $exists: false } }] },
      { $set: { brandName: name, brandId: brandSlug(name) } },
    )
  }
  process.stderr.write(`ShopSphere catalogue seed complete: ${result.upsertedCount} products added; ${activeCount} active products and ${brandNames.length} brands available (${brandSeed.upsertedCount} brands added).\n`)
  await mongoose.disconnect()
}

seedCatalogue().catch(async (error) => {
  process.stderr.write(`ShopSphere catalogue seed failed: ${error.message}\n`)
  await mongoose.disconnect()
  process.exitCode = 1
})
