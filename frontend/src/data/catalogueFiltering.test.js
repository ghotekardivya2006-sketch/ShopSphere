import test from 'node:test'
import assert from 'node:assert/strict'
import { demoProducts } from './demoCatalogue.js'
import { filterCatalogueProducts } from './catalogueFiltering.js'

test('demo catalogue contains the complete bundled sample catalogue', () => {
  assert.ok(demoProducts.length >= 120)
  assert.ok(demoProducts.every((product) => product.id && product.image && product.brand && product.priceInRupees > 0))
})

test('demo catalogue search and combined brand/category/price filters work', () => {
  const results = filterCatalogueProducts(demoProducts, {
    search: 'Nike',
    filters: {
      categories: ['Sports and Fitness'],
      brands: ['Nike'],
      minPrice: '500',
      maxPrice: '1500',
      minRating: 0,
      inStockOnly: true,
    },
    sortBy: 'price-asc',
    page: 1,
    pageSize: 8,
  })

  assert.ok(results.total > 0)
  assert.ok(results.products.every((product) => product.brand === 'Nike'
    && product.category === 'Sports and Fitness'
    && product.priceInRupees >= 500
    && product.priceInRupees <= 1500
    && product.inStock))
})

test('demo catalogue sorting and pagination report consistent totals', () => {
  const results = filterCatalogueProducts(demoProducts, {
    sortBy: 'price-desc',
    page: 2,
    pageSize: 10,
  })

  assert.equal(results.total, demoProducts.length)
  assert.equal(results.page, 2)
  assert.equal(results.products.length, 10)
  assert.ok(results.products[0].priceInRupees >= results.products[1].priceInRupees)
})
