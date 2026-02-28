"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiRequest } from "@/lib/api";

type Product = {
  product_code: string;
  display_name: string;
  category: string;
  base_price?: number | null;
};

type CartItem = {
  productCode: string;
  productName: string;
  quantityEa: number;
  unitPrice: number;
};

export default function PosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orderNumber, setOrderNumber] = useState(`ORD-${Date.now()}`);
  const [cashierName, setCashierName] = useState("Cashier");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paidAmount, setPaidAmount] = useState("0");
  const [selectedProductCode, setSelectedProductCode] = useState("");
  const [quantityEa, setQuantityEa] = useState("1");
  const [unitPrice, setUnitPrice] = useState("0");
  const [productQuery, setProductQuery] = useState("");
  const [items, setItems] = useState<CartItem[]>([]);
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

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

  const selectedProduct = useMemo(() => {
    return products.find((item) => item.product_code === selectedProductCode) ?? null;
  }, [products, selectedProductCode]);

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

  function chooseProduct(product: Product) {
    setSelectedProductCode(product.product_code);
    if (typeof product.base_price === "number") {
      setUnitPrice(product.base_price.toFixed(2));
    }
    setIsProductModalOpen(false);
  }

  function addItem() {
    if (!selectedProduct) {
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        productCode: selectedProduct.product_code,
        productName: selectedProduct.display_name,
        quantityEa: Number(quantityEa),
        unitPrice: Number(unitPrice)
      }
    ]);

    setSelectedProductCode("");
    setQuantityEa("1");
    setUnitPrice("0");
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
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to submit order");
    }
  }

  const subtotal = items.reduce((sum, item) => sum + item.quantityEa * item.unitPrice, 0);

  return (
    <div className="space-y-6 pb-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">POS Checkout</h2>
        <p className="mt-1 text-sm text-slate-500">Create sales orders quickly with product picker and auto base pricing.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Order Number" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Cashier" value={cashierName} onChange={(event) => setCashierName(event.target.value)} />
          <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="transfer">Transfer</option>
          </select>
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Paid Amount" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold">Add Item</h3>
          <button
            onClick={() => setIsProductModalOpen(true)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Pick Product
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
            value={selectedProduct ? `${selectedProduct.product_code} - ${selectedProduct.display_name}` : ""}
            placeholder="No product selected"
            readOnly
          />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Qty EA" value={quantityEa} onChange={(event) => setQuantityEa(event.target.value)} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Unit Price" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} />
        </div>

        <div className="mt-4 flex justify-end">
          <button
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
            onClick={addItem}
            disabled={!selectedProductCode}
          >
            Add to Cart
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold">Cart</h3>
          <div className="text-right">
            <p className="text-xs text-slate-500">Subtotal</p>
            <p className="text-lg font-semibold">{subtotal.toFixed(2)}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Product</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Code</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Qty</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Price</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, index) => (
                <tr key={`${item.productCode}-${index}`} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-800">{item.productName}</td>
                  <td className="px-3 py-2">{item.productCode}</td>
                  <td className="px-3 py-2">{item.quantityEa}</td>
                  <td className="px-3 py-2">{item.unitPrice.toFixed(2)}</td>
                  <td className="px-3 py-2">{(item.quantityEa * item.unitPrice).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between">
          {error ? <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : <span />}
          <button
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
            disabled={items.length === 0}
            onClick={submitOrder}
          >
            Complete Sale
          </button>
        </div>
      </section>

      {result ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold">Receipt Data</h3>
          <pre className="mt-3 overflow-x-auto rounded-md bg-slate-900 p-4 text-xs text-slate-100">{JSON.stringify(result, null, 2)}</pre>
        </section>
      ) : null}

      <Modal isOpen={isProductModalOpen} title="Select Product" onClose={() => setIsProductModalOpen(false)}>
        <input
          className="mb-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          placeholder="Search code, name, category"
          value={productQuery}
          onChange={(event) => setProductQuery(event.target.value)}
        />
        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {filteredProducts.map((product) => (
            <button
              key={product.product_code}
              onClick={() => chooseProduct(product)}
              className="w-full rounded-lg border border-slate-200 px-3 py-3 text-left hover:bg-slate-50"
            >
              <p className="text-sm font-semibold text-slate-800">{product.display_name}</p>
              <p className="text-xs text-slate-500">{product.product_code} • {product.category}</p>
              <p className="mt-1 text-xs text-slate-600">Base price: {product.base_price != null ? product.base_price.toFixed(2) : "Not set"}</p>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
