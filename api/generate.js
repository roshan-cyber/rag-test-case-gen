import {
  searchSimilarRequirements,
  generateTestCases
} from '../backend/services/rag.js'

const modules = [
  { id: 'login', name: 'Login', description: 'User authentication and access control.' },
  { id: 'dashboard', name: 'Dashboard', description: 'Home dashboard and analytics overview.' },
  { id: 'catalog', name: 'Product Catalog', description: 'Product browsing, search, and listing.' },
  { id: 'cart', name: 'Shopping Cart', description: 'Cart management and item summaries.' },
  { id: 'checkout', name: 'Checkout', description: 'Order placement, payment, and confirmation.' },
  { id: 'orders', name: 'Orders', description: 'User order history and tracking.' },
  { id: 'account', name: 'Account Management', description: 'User profile, settings, and preferences.' },
  { id: 'support', name: 'Customer Support', description: 'Help center, tickets, and communication.' },
  { id: 'promotions', name: 'Promotions & Offers', description: 'Coupons, discounts, and marketing campaigns.' },
  { id: 'analytics', name: 'Analytics & Reporting', description: 'Business metrics and reporting dashboards.' }
]

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: 'Method not allowed' })
    }

    const { query, provider } = req.body || {}

    const vectorResults = await searchSimilarRequirements(query || '', provider)
    const output = await generateTestCases(query || '', modules, '', vectorResults, provider)

    return res.status(200).json({ success: true, output, retrieval: vectorResults })
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message })
  }
}
