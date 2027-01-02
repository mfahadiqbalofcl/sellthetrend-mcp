// Invented products. Nothing here comes from a real store or from Sell The Trend.
export const products = [
  { name: "Folding Desk Riser", price: "$34.00", orders: "1,204", sales: "$40,936" },
  { name: "Cable Comb Set", price: "$9.50", orders: "3,310", sales: "$31,445" },
  { name: "Clip-On Monitor Shelf", price: "$18.99", orders: "640", sales: "$12,153" },
  { name: "Under-Desk Drawer", price: "$22.00", orders: "95", sales: "$2,090" },
  { name: "Felt Desk Mat", price: "Non-USD", orders: "410", sales: null },
  { name: "Magnetic Pen Rest", price: "$12.00", orders: null, sales: null },
];

const names = ["folding-desk-riser", "cable-comb-set"];
export const detailOf = (name, cost, price, profit) => ({
  text: `${name}\n${cost}\nProduct cost\n${price}\nSelling price\n${profit}\nProfit margin\n1,204\nOrders\n$40,936\nTotal sales\n6\n# of suppliers\n2\n# stores selling\n14%\nLow competition\nLow competition: Few stores sell this product.\nHealthy profit margin: There is room for ads.\nTotal last 30 days\n88\nTotal last 14 days\n41\nTotal last 7 days\n19\nshop-one.example\n$2,300/m\nshop-two.example\n$910/m\nInterest\nHome office\nStationery\nJobs and careers\nAudience Details\nGender\nBoth\nAge\n25-54\nOccupation\nOffice worker`,
  links: [
    { t: "shop-one.example", h: `https://shop-one.example/products/${names[0]}` },
    { t: "shop-two.example", h: `https://shop-two.example/products/${names[0]}` },
    { t: "Example Supplier", h: "https://www.aliexpress.com/item/0000000000000000.html" },
    { t: "Ads", h: "https://www.facebook.com/ads/library/?q=desk" },
  ],
});
