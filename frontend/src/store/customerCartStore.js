import { create } from "zustand"
import api from "../services/api"
import toast from "react-hot-toast"

const STORAGE_KEY = "customerCart"

const loadCart = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

const saveCart = (cart) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  } catch (err) {
    console.error("Failed to save cart:", err)
  }
}

export const useCustomerCartStore = create((set, get) => ({
  cart: loadCart(),

  syncCartWithServer: async () => {
    try {
      const token = localStorage.getItem("token")
      const rawUser = localStorage.getItem("user")
      if (!token || !rawUser) return
      
      const user = JSON.parse(rawUser)
      if (user.role !== "customer") return

      const { cart } = get()
      await api.post("/customers/cart", { cart })
    } catch (err) {
      console.error("Failed to sync cart with server:", err)
    }
  },

  fetchCartFromServer: async () => {
    try {
      const token = localStorage.getItem("token")
      const rawUser = localStorage.getItem("user")
      if (!token || !rawUser) return
      
      const user = JSON.parse(rawUser)
      if (user.role !== "customer") return

      const res = await api.get("/customers/cart")
      if (Array.isArray(res.data)) {
        const cartWithPrices = res.data.map((item) => {
          const sizeObj = item.sizes?.find((s) => s.size === item.size)
          const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : (item.customerPrice || item.price)) || 0
          const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : item.distributorPrice) || 0
          return { ...item, customerPrice: cPrice, distributorPrice: dPrice }
        })
        set({ cart: cartWithPrices })
        saveCart(cartWithPrices)
      }
    } catch (err) {
      console.error("Failed to fetch cart from server:", err)
    }
  },

  addToCart: (product) => {
    const size = product.size || ""
    const sizeObj = product.sizes?.find((s) => s.size === size)
    const sizeStock = sizeObj ? (sizeObj.stock || 0) : (product.stock || 0)

    const existing = get().cart.find((i) => i._id === product._id && i.size === size)
    if (existing) {
      if (existing.qty >= sizeStock) {
        toast.error("Maximum stock level reached")
        return
      }
      const next = get().cart.map((i) =>
        (i._id === product._id && i.size === size) ? { ...i, qty: i.qty + 1 } : i
      )
      set({ cart: next })
      saveCart(next)
      get().syncCartWithServer()
    } else {
      const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : (product.customerPrice || product.price)) || 0
      const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : product.distributorPrice) || 0
      const itemToAdd = { ...product, customerPrice: cPrice, distributorPrice: dPrice, size, qty: 1 }
      const next = [...get().cart, itemToAdd]
      set({ cart: next })
      saveCart(next)
      get().syncCartWithServer()
    }
  },

  addWithQty: (product, qty) => {
    const size = product.size || ""
    const sizeObj = product.sizes?.find((s) => s.size === size)
    const sizeStock = sizeObj ? (sizeObj.stock || 0) : (product.stock || 0)

    const existing = get().cart.find((i) => i._id === product._id && i.size === size)
    const currentQty = existing ? existing.qty : 0
    if (currentQty + qty > sizeStock) {
      toast.error(`Cannot add more than available stock (${sizeStock} units)`)
      return
    }

    if (existing) {
      const next = get().cart.map((i) =>
        (i._id === product._id && i.size === size) ? { ...i, qty: i.qty + qty } : i
      )
      set({ cart: next })
      saveCart(next)
      get().syncCartWithServer()
    } else {
      const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : (product.customerPrice || product.price)) || 0
      const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : product.distributorPrice) || 0
      const itemToAdd = { ...product, customerPrice: cPrice, distributorPrice: dPrice, size, qty }
      const next = [...get().cart, itemToAdd]
      set({ cart: next })
      saveCart(next)
      get().syncCartWithServer()
    }
  },

  updateQty: (id, size, qty) => {
    const s = size || ""
    const item = get().cart.find((i) => i._id === id && i.size === s)
    if (!item) return

    const sizeObj = item.sizes?.find((so) => so.size === s)
    const sizeStock = sizeObj ? (sizeObj.stock || 0) : (item.stock || 0)

    if (qty > sizeStock) {
      toast.error(`Only ${sizeStock} units are in stock`)
      qty = sizeStock
    }

    const next =
      qty < 1
        ? get().cart.filter((i) => !(i._id === id && i.size === s))
        : get().cart.map((i) => (i._id === id && i.size === s ? { ...i, qty } : i))
    set({ cart: next })
    saveCart(next)
    get().syncCartWithServer()
  },

  removeFromCart: (id, size) => {
    const s = size || ""
    const next = get().cart.filter((i) => !(i._id === id && i.size === s))
    set({ cart: next })
    saveCart(next)
    get().syncCartWithServer()
  },

  clearCart: () => {
    set({ cart: [] })
    saveCart([])
    get().syncCartWithServer()
  },

  total: () =>
    get().cart.reduce((sum, i) => sum + (Number(i.customerPrice) || 0) * (Number(i.qty) || 0), 0),

  itemCount: () =>
    get().cart.reduce((sum, i) => sum + i.qty, 0),
}))

export default useCustomerCartStore
