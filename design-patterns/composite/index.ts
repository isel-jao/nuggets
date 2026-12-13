// The Composite pattern lets you build part-whole trees and treat one object and a group of objects the same way.

// When to use it
// ✅ The data is naturally a tree of arbitrary depth.
// ✅ Clients should handle single items and groups the same way.
// ❌ The structure is flat or has a fixed depth.
// ❌ Leaves and groups need very different APIs, so forcing a shared interface would be awkward.

type Product = { type: "product"; name: string; price: number };
type Bundle = {
  type: "bundle";
  name: string;
  discount: number;
  items: (Product | Bundle)[];
};

function cartTotal(cart: (Product | Bundle)[]) {
  let total = 0;
  for (const item of cart) {
    if (item.type === "product") {
      total += item.price;
    } else {
      let bundleTotal = 0;
      for (const sub of item.items) {
        if (sub.type === "product") bundleTotal += sub.price;
        else {
          // a bundle inside a bundle... and another level? copy-paste again?
          let inner = 0;
          for (const x of sub.items) if (x.type === "product") inner += x.price; // stops at depth 2
          bundleTotal += inner * (1 - sub.discount);
        }
      }
      total += bundleTotal * (1 - item.discount);
    }
  }
  return total;
}

const cart: (Product | Bundle)[] = [
  { type: "product", name: "A", price: 10 },
  {
    type: "bundle",
    name: "B",
    discount: 0.1,
    items: [
      { type: "product", name: "C", price: 20 },
      {
        type: "bundle",
        name: "D",
        discount: 0.2,
        items: [{ type: "product", name: "E", price: 30 }],
      },
    ],
  },
];

console.log(cartTotal(cart)); // should calculate the total price of the cart
