import Order from "../models/Order.js";
import CustomerOrder from "../models/CustomerOrder.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

// GET /api/analytics/ai-insights — Combined analytics and intelligent insights
export const getAIAnalytics = async (req, res) => {
  try {
    // 1. Fetch approved orders from both collections
    const distOrders = await Order.find({ status: "Approved" }).populate("distributorId", "name area shopName");
    const custOrders = await CustomerOrder.find({ status: "Approved" }).populate("customerId", "name area");

    // 2. Pending vs Approved statistics
    const pendingDistCount = await Order.countDocuments({ status: { $in: ["Pending Verification", "Pending Review"] } });
    const approvedDistCount = await Order.countDocuments({ status: "Approved" });
    const pendingCustCount = await CustomerOrder.countDocuments({ status: "Pending" });
    const approvedCustCount = await CustomerOrder.countDocuments({ status: "Approved" });

    // 3. Combined Monthly Sales Trends (Revenue)
    const monthlyTrends = {}; // key: "YYYY-MM"
    const addOrderToTrend = (order) => {
      const date = new Date(order.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyTrends[key] = (monthlyTrends[key] || 0) + (order.totalAmount || 0);
    };
    distOrders.forEach(addOrderToTrend);
    custOrders.forEach(addOrderToTrend);

    const formattedTrends = Object.entries(monthlyTrends)
      .map(([month, sales]) => ({ month, sales }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // 4. Area-wise sales performance
    const areaSales = {};
    const addOrderToArea = (order, userField) => {
      const user = order[userField];
      const area = user?.area || "Unknown Area";
      areaSales[area] = (areaSales[area] || 0) + (order.totalAmount || 0);
    };
    distOrders.forEach(o => addOrderToArea(o, "distributorId"));
    custOrders.forEach(o => addOrderToArea(o, "customerId"));

    const formattedAreaSales = Object.entries(areaSales)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // 5. Best-performing distributors & customers
    const distSales = {};
    distOrders.forEach(o => {
      const name = o.distributorId?.name || "Independent/Direct";
      distSales[name] = (distSales[name] || 0) + (o.totalAmount || 0);
    });
    const topDistributors = Object.entries(distSales)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // 6. Most ordered products
    const productCounts = {};
    const addProductsToCount = (ordersList) => {
      ordersList.forEach(o => {
        if (Array.isArray(o.products)) {
          o.products.forEach(p => {
            if (!p) return;
            const name = p.name || "Unknown Product";
            productCounts[name] = (productCounts[name] || 0) + (p.qty || 0);
          });
        }
      });
    };
    addProductsToCount(distOrders);
    addProductsToCount(custOrders);

    const topProducts = Object.entries(productCounts)
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 7);

    // 7. Frequently ordered product combinations (Market Basket Analysis)
    const combinations = {};
    const processBundles = (ordersList) => {
      ordersList.forEach(o => {
        if (Array.isArray(o.products) && o.products.length > 1) {
          const names = o.products.map(p => p?.name).filter(Boolean);
          // Get unique product names per order
          const uniqueNames = [...new Set(names)].sort();
          // Find all pairs
          for (let i = 0; i < uniqueNames.length; i++) {
            for (let j = i + 1; j < uniqueNames.length; j++) {
              const pair = `${uniqueNames[i]} + ${uniqueNames[j]}`;
              combinations[pair] = (combinations[pair] || 0) + 1;
            }
          }
        }
      });
    };
    processBundles(distOrders);
    processBundles(custOrders);

    const topCombinations = Object.entries(combinations)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pair, count]) => ({ pair, count }));

    // 8. Growth Analysis: compare this month's product sales vs last month's
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const currentMonthQty = {};
    const prevMonthQty = {};

    const groupMonthlyQty = (ordersList) => {
      ordersList.forEach(o => {
        const orderDate = new Date(o.createdAt);
        const oMonth = orderDate.getMonth();
        const oYear = orderDate.getFullYear();
        
        if (Array.isArray(o.products)) {
          o.products.forEach(p => {
            if (!p) return;
            const name = p.name || "Unknown Product";
            if (oYear === currentYear && oMonth === currentMonth) {
              currentMonthQty[name] = (currentMonthQty[name] || 0) + (p.qty || 0);
            } else if (oYear === prevYear && oMonth === prevMonth) {
              prevMonthQty[name] = (prevMonthQty[name] || 0) + (p.qty || 0);
            }
          });
        }
      });
    };
    groupMonthlyQty(distOrders);
    groupMonthlyQty(custOrders);

    // Calculate growth rate for each product
    const growthRates = [];
    Object.keys(currentMonthQty).forEach(name => {
      const curQty = currentMonthQty[name] || 0;
      const prevQty = prevMonthQty[name] || 0;
      if (prevQty > 0) {
        const growth = ((curQty - prevQty) / prevQty) * 100;
        growthRates.push({ name, growth: parseFloat(growth.toFixed(1)), currentQty: curQty, prevQty });
      } else {
        growthRates.push({ name, growth: 100.0, currentQty: curQty, prevQty: 0 }); // New items
      }
    });

    const fastestGrowing = growthRates
      .filter(g => g.growth > 0)
      .sort((a, b) => b.growth - a.growth)
      .slice(0, 3);

    const decliningSales = growthRates
      .filter(g => g.growth < 0)
      .sort((a, b) => a.growth - b.growth) // Most negative first
      .slice(0, 3);

    // 9. Generate AI Business Insights list
    const insights = [];

    // Revenue split insight
    const distRevenue = distOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const custRevenue = custOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const totalRev = distRevenue + custRevenue;
    if (totalRev > 0) {
      insights.push(
        `Wholesale distributor sales account for ₹${distRevenue.toLocaleString()} (${((distRevenue/totalRev)*100).toFixed(0)}% of revenue), and consumer retail accounts for ₹${custRevenue.toLocaleString()} (${((custRevenue/totalRev)*100).toFixed(0)}%).`
      );
    }

    // Top sales area insight
    if (formattedAreaSales.length > 0) {
      insights.push(
        `The highest performing sales region is "${formattedAreaSales[0].name}" contributing ₹${formattedAreaSales[0].value.toLocaleString()} in approved orders.`
      );
    }

    // Growth trends insight
    if (fastestGrowing.length > 0) {
      insights.push(
        `Demand is rising rapidly for "${fastestGrowing[0].name}" with a sales growth of +${fastestGrowing[0].growth}% compared to last month.`
      );
    }
    if (decliningSales.length > 0) {
      insights.push(
        `Warning: Sales for "${decliningSales[0].name}" have declined by ${Math.abs(decliningSales[0].growth)}% this month. Adjust inventory accordingly.`
      );
    }

    // High purchasing distributor insight
    if (topDistributors.length > 0) {
      insights.push(
        `Distributor "${topDistributors[0].name}" has the highest purchase activity with total orders worth ₹${topDistributors[0].value.toLocaleString()}.`
      );
    }

    // Frequently bought together insight
    if (topCombinations.length > 0) {
      insights.push(
        `Bundle Opportunity: Products frequently ordered together are: [${topCombinations[0].pair}]. Consider offering combined discount packages.`
      );
    }

    res.json({
      revenueSplit: { distributor: distRevenue, customer: custRevenue },
      orderCounts: {
        pendingDist: pendingDistCount,
        approvedDist: approvedDistCount,
        pendingCust: pendingCustCount,
        approvedCust: approvedCustCount
      },
      monthlyTrends: formattedTrends,
      areaSales: formattedAreaSales,
      topDistributors,
      topProducts,
      topCombinations,
      fastestGrowing,
      decliningSales,
      insights
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/analytics/sync-predictions — Trigger prediction sync manual endpoint
export const triggerSyncPredictions = async (req, res) => {
  try {
    const { syncDemandPredictions } = await import("../utils/demandScheduler.js");
    const result = await syncDemandPredictions();
    res.json({ message: "Prediction sync completed successfully", details: result });
  } catch (err) {
    res.status(500).json({ message: `Sync failed: ${err.message}` });
  }
};

// POST /api/analytics/retrain — Trigger training manual endpoint
export const triggerRetrainModel = async (req, res) => {
  try {
    const { retrainDemandModel } = await import("../utils/demandScheduler.js");
    const result = await retrainDemandModel();
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: `Retraining failed: ${err.message}` });
  }
};
