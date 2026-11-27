import Order from "../models/Order.js";
import CustomerOrder from "../models/CustomerOrder.js";
import Product from "../models/Product.js";

// GET /api/stock-alerts — Calculate sales velocity and get depletion metrics
export const getStockAlerts = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // 1. Fetch approved orders from both distributor and customer streams in the last 30 days
    const distOrders = await Order.find({
      status: "Approved",
      createdAt: { $gte: thirtyDaysAgo }
    });

    const custOrders = await CustomerOrder.find({
      status: "Approved",
      createdAt: { $gte: thirtyDaysAgo }
    });

    // 2. Sum the quantities sold grouped by product id and size
    // key: `${productId}_${size || 'default'}`
    const salesMap = {};
    
    // Process distributor orders
    distOrders.forEach(o => {
      if (Array.isArray(o.products)) {
        o.products.forEach(p => {
          if (!p) return;
          const prodId = p._id || p.productId;
          if (!prodId) return;
          const key = `${prodId.toString()}_${p.size || "default"}`;
          salesMap[key] = (salesMap[key] || 0) + (p.qty || 0);
        });
      }
    });

    // Process customer orders
    custOrders.forEach(o => {
      if (Array.isArray(o.products)) {
        o.products.forEach(p => {
          if (!p) return;
          const prodId = p._id;
          if (!prodId) return;
          const key = `${prodId.toString()}_${p.size || "default"}`;
          salesMap[key] = (salesMap[key] || 0) + (p.qty || 0);
        });
      }
    });

    // 3. Evaluate each product and compute alerts
    const products = await Product.find({});
    const alerts = [];

    for (const prod of products) {
      let prodVelocity = 0;
      let totalStock = prod.stock || 0;
      
      const hasSizes = prod.sizes && prod.sizes.length > 0;
      
      if (hasSizes) {
        let sizesAlerts = [];
        prod.sizes.forEach(szObj => {
          const key = `${prod._id.toString()}_${szObj.size}`;
          const qtySold = salesMap[key] || 0;
          const velocity = qtySold / 30; // units/day
          prodVelocity += velocity;
          
          const daysLeft = velocity > 0 ? szObj.stock / velocity : Infinity;
          
          // Conditions for alert:
          // A. Stock is below or equal to the lowStockLimit
          // B. Out of stock soon (daysLeft <= 7)
          if (szObj.stock <= prod.lowStockLimit || daysLeft <= 7) {
            let priority = "LOW";
            if (daysLeft <= 3) priority = "CRITICAL";
            else if (daysLeft <= 7) priority = "HIGH";
            else if (szObj.stock === 0) priority = "OUT_OF_STOCK";

            sizesAlerts.push({
              size: szObj.size,
              stock: szObj.stock,
              salesVelocity: parseFloat(velocity.toFixed(2)),
              daysToDepletion: isFinite(daysLeft) ? Math.round(daysLeft) : -1,
              priority
            });
          }
        });
        
        if (sizesAlerts.length > 0) {
          alerts.push({
            productId: prod._id,
            name: prod.name,
            category: prod.category,
            lowStockLimit: prod.lowStockLimit,
            predictedDemand: prod.predictedDemand || 0,
            sizes: sizesAlerts,
            overallStock: totalStock,
            hasSizes: true
          });
        }
      } else {
        const key = `${prod._id.toString()}_default`;
        const qtySold = salesMap[key] || 0;
        const velocity = qtySold / 30;
        prodVelocity = velocity;
        
        const daysLeft = velocity > 0 ? prod.stock / velocity : Infinity;

        if (prod.stock <= prod.lowStockLimit || daysLeft <= 7) {
          let priority = "LOW";
          if (prod.stock === 0) priority = "OUT_OF_STOCK";
          else if (daysLeft <= 3) priority = "CRITICAL";
          else if (daysLeft <= 7) priority = "HIGH";

          alerts.push({
            productId: prod._id,
            name: prod.name,
            category: prod.category,
            lowStockLimit: prod.lowStockLimit,
            predictedDemand: prod.predictedDemand || 0,
            size: "None",
            stock: prod.stock,
            salesVelocity: parseFloat(velocity.toFixed(2)),
            daysToDepletion: isFinite(daysLeft) ? Math.round(daysLeft) : -1,
            priority,
            hasSizes: false
          });
        }
      }

      // Save calculated metrics in product document for caching
      prod.salesVelocity = parseFloat(prodVelocity.toFixed(2));
      const overallDays = prodVelocity > 0 ? totalStock / prodVelocity : -1;
      prod.daysToDepletion = isFinite(overallDays) ? Math.round(overallDays) : -1;
      await prod.save();
    }

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
