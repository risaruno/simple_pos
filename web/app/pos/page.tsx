"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiRequest } from "@/lib/api";

type Product = {
  product_code: string;
  display_name: string;
  category: string;
  sell_price?: number | null;
};

type CartItem = {
  productCode: string;
  productName: string;
  quantityEa: number;
  unitPrice: number;
};

export default function PosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<CartItem[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [orderNumber, setOrderNumber] = useState(`ORD-${Date.now()}`);
  const [cashierName, setCashierName] = useState("Cashier");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paidAmount, setPaidAmount] = useState("0");
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const data = await apiRequest<Product[]>("/products");
        setProducts(data);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load products");
      }
    };

    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const query = productQuery.trim().toLowerCase();
    if (!query) {
      return products;
    }

    return products.filter((item) => {
      return (
        item.product_code.toLowerCase().includes(query) ||
        item.display_name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      );
    });
  }, [products, productQuery]);

  function addProductToCart(product: Product) {
    const unitPrice = product.sell_price ?? 0;

    setItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.productCode === product.product_code);
      if (existingIndex === -1) {
        return [
          ...prev,
          {
            productCode: product.product_code,
            productName: product.display_name,
            quantityEa: 1,
            unitPrice
          }
        ];
      }

      return prev.map((item, index) =>
        index === existingIndex
          ? {
              ...item,
              quantityEa: item.quantityEa + 1
            }
          : item
      );
    });
  }

  function updateItemQuantity(productCode: string, nextQuantity: number) {
    if (nextQuantity <= 0) {
      setItems((prev) => prev.filter((item) => item.productCode !== productCode));
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.productCode === productCode
          ? {
              ...item,
              quantityEa: nextQuantity
            }
          : item
      )
    );
  }

  function removeItem(productCode: string) {
    setItems((prev) => prev.filter((item) => item.productCode !== productCode));
  }

  async function submitOrder() {
    try {
      setError(null);
      const data = await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify({
          orderNumber,
          paymentMethod,
          paidAmount: Number(paidAmount),
          cashierName,
          items: items.map((item) => ({
            productCode: item.productCode,
            quantityEa: item.quantityEa,
            unitPrice: item.unitPrice
          }))
        })
      });

      setResult(data);
      setItems([]);
      setOrderNumber(`ORD-${Date.now()}`);
      setPaidAmount("0");
      setIsCartModalOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to submit order");
    }
  }

  const subtotal = items.reduce((sum, item) => sum + item.quantityEa * item.unitPrice, 0);
  const cartCount = items.reduce((sum, item) => sum + item.quantityEa, 0);

  return (
    <div className="space-y-6 pb-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Marketplace POS</h2>
            <p className="mt-1 text-sm text-slate-500">Browse products and add to cart without leaving this page.</p>
          </div>
          <button
            onClick={() => setIsCartModalOpen(true)}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Cart ({cartCount}) • {subtotal.toFixed(2)}
          </button>
        </div>

        <input
          className="mt-4 w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-sm"
          placeholder="Search product, code, category"
          value={productQuery}
          onChange={(event) => setProductQuery(event.target.value)}
        />
      </section>

      {error ? <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filteredProducts.map((product) => (
          <article key={product.product_code} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">{product.display_name}</p>
            <p className="mt-1 text-xs text-slate-500">{product.product_code} • {product.category}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">
              {product.sell_price != null ? product.sell_price.toFixed(2) : "0.00"}
            </p>
            <button
              onClick={() => addProductToCart(product)}
              className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Add to Cart
            </button>
          </article>
        ))}
      </section>

      {result ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold">Receipt Data</h3>
          <pre className="mt-3 overflow-x-auto rounded-md bg-slate-900 p-4 text-xs text-slate-100">{JSON.stringify(result, null, 2)}</pre>
        </section>
      ) : null}

      <Modal isOpen={isCartModalOpen} title="Cart & Checkout" onClose={() => setIsCartModalOpen(false)} widthClassName="max-w-4xl">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h4 className="mb-2 text-sm font-semibold text-slate-700">Cart Items</h4>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-slate-600">Product</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-600">Qty</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-600">Price</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-600">Total</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.productCode}>
                      <td className="px-3 py-2 font-medium text-slate-800">{item.productName}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateItemQuantity(item.productCode, item.quantityEa - 1)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            -
                          </button>
                          <span>{item.quantityEa}</span>
                          <button
                            onClick={() => updateItemQuantity(item.productCode, item.quantityEa + 1)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2">{item.unitPrice.toFixed(2)}</td>
                      <td className="px-3 py-2">{(item.quantityEa * item.unitPrice).toFixed(2)}</td>
                      <td className="px-3 py-2">
                        <button
                          onClick={() => removeItem(item.productCode)}
                          className="rounded-md border border-rose-200 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="mb-3 text-sm font-semibold text-slate-700">Checkout</h4>
            <div className="space-y-3">
              <input className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Order Number" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} />
              <input className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Cashier" value={cashierName} onChange={(event) => setCashierName(event.target.value)} />
              <select className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="transfer">Transfer</option>
              </select>
              <input className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Paid Amount" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} />
              <div className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-800">
                Subtotal: {subtotal.toFixed(2)}
              </div>
              <button
                className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
                disabled={items.length === 0}
                onClick={submitOrder}
              >
                Complete Sale
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
