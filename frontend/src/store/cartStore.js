import { create } from "zustand"
import api from "../services/api"
import toast from "react-hot-toast"

// ── helpers ────────────────────────────────────────────────────────────────────
const isDistributor = () => {
  try {
    const u = JSON.parse(localStorage.getItem("user"))
    return u?.role === "distributor"
  } catch { return false }
}

// Debounced save — waits 600 ms after the last change before hitting the API
let saveTimer = null
const scheduleSave = (cart) => {
  if (!isDistributor()) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    api.put("/users/cart", cart.map(({ _id, qty, size }) => ({ _id, qty, size: size || "" })))
      .catch(() => {}) // silent — cart is already correct in memory
  }, 600)
}

// ── store ──────────────────────────────────────────────────────────────────────
export const useCartStore = create((set, get) => ({
  cart: [],
  hydrated: false,

  // Called once on app boot — loads cart from DB for distributors
  hydrate: async () => {
    if (get().hydrated) return
    if (!isDistributor()) { set({ hydrated: true }); return }
    try {
      const { data } = await api.get("/users/cart")
      const cartWithPrices = data.map((item) => {
        const sizeObj = item.sizes?.find((s) => s.size === item.size)
        const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : item.distributorPrice) || 0
        const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : item.customerPrice) || 0
        return { ...item, distributorPrice: dPrice, customerPrice: cPrice }
      })
      set({ cart: cartWithPrices, hydrated: true })
    } catch {
      set({ hydrated: true })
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
      const next = get().cart.map((i) => (i._id === product._id && i.size === size) ? { ...i, qty: i.qty + 1 } : i)
      set({ cart: next })
      scheduleSave(next)
    } else {
      const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : product.distributorPrice) || 0
      const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : product.customerPrice) || 0
      const itemToAdd = { ...product, distributorPrice: dPrice, customerPrice: cPrice, size, qty: 1 }
      const next = [...get().cart, itemToAdd]
      set({ cart: next })
      scheduleSave(next)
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
      const next = get().cart.map((i) => (i._id === product._id && i.size === size) ? { ...i, qty: i.qty + qty } : i)
      set({ cart: next })
      scheduleSave(next)
    } else {
      const dPrice = Number((sizeObj && sizeObj.distributorPrice > 0) ? sizeObj.distributorPrice : product.distributorPrice) || 0
      const cPrice = Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : product.customerPrice) || 0
      const itemToAdd = { ...product, distributorPrice: dPrice, customerPrice: cPrice, size, qty }
      const next = [...get().cart, itemToAdd]
      set({ cart: next })
      scheduleSave(next)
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

    const next = qty < 1
      ? get().cart.filter((i) => !(i._id === id && i.size === s))
      : get().cart.map((i) => (i._id === id && i.size === s ? { ...i, qty } : i))
    set({ cart: next })
    scheduleSave(next)
  },

  removeFromCart: (id, size) => {
    const s = size || ""
    const next = get().cart.filter((i) => !(i._id === id && i.size === s))
    set({ cart: next })
    scheduleSave(next)
  },

  clearCart: () => {
    set({ cart: [] })
    scheduleSave([])
  },

  total: () =>
    get().cart.reduce((sum, i) => sum + (Number(i.distributorPrice) || 0) * (Number(i.qty) || 0), 0),

  itemCount: () =>
    get().cart.reduce((sum, i) => sum + i.qty, 0),

  checkoutStep: (() => {
    const saved = Number(localStorage.getItem("checkoutStep") || 0)
    return isNaN(saved) || saved === 3 ? 0 : saved
  })(),
  chequeNumber: localStorage.getItem("chequeNumber") || "",
  bankName: localStorage.getItem("bankName") || "",
  chequeFile: null,

  paymentMode: localStorage.getItem("paymentMode") || "check",

  setCheckoutStep: (step) => {
    localStorage.setItem("checkoutStep", step)
    set({ checkoutStep: step })
  },
  setChequeNumber: (num) => {
    localStorage.setItem("chequeNumber", num)
    set({ chequeNumber: num })
  },
  setBankName: (name) => {
    localStorage.setItem("bankName", name)
    set({ bankName: name })
  },
  setChequeFile: (file) => set({ chequeFile: file }),
  setPaymentMode: (mode) => {
    localStorage.setItem("paymentMode", mode)
    set({ paymentMode: mode })
  },

  reset: () => {
    localStorage.removeItem("checkoutStep")
    localStorage.removeItem("chequeNumber")
    localStorage.removeItem("bankName")
    set({
      cart: [],
      hydrated: false,
      checkoutStep: 0,
      chequeNumber: "",
      bankName: "",
      chequeFile: null,
      paymentMode: "check",
    })
  },
}))

export default useCartStore
