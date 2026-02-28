"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiRequest } from "@/lib/api";

type Product = {
  id: string;
  product_code: string;
  category: string;
  sub_category: string;
  display_name: string;
  unit_type: string;
  net_weight: string;
  storage_type: string;
  origin_country: string;
  buy_price?: number | null;
  base_price?: number | null;
  margin_percent?: number | null;
  barcode?: string | null;
  hs_code?: string | null;
  remarks?: string | null;
  name_kr?: string | null;
  name_en?: string | null;
  name_id?: string | null;
};

type ProductForm = {
  productCode: string;
  category: string;
  subCategory: string;
  displayName: string;
  unitType: string;
  netWeight: string;
  storageType: string;
  originCountry: string;
  buyPrice: string;
  basePrice: string;
  marginPercent: string;
  barcode: string;
  hsCode: string;
  remarks: string;
  nameKr: string;
  nameEn: string;
  nameId: string;
};

const initialForm: ProductForm = {
  productCode: "",
  category: "",
  subCategory: "",
  displayName: "",
  unitType: "",
  netWeight: "",
  storageType: "Frozen",
  originCountry: "",
  buyPrice: "",
  basePrice: "",
  marginPercent: "",
  barcode: "",
  hsCode: "",
  remarks: "",
  nameKr: "",
  nameEn: "",
  nameId: ""
};

function asNumber(value: string): number | undefined {
  if (!value.trim()) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<ProductForm>(initialForm);
  const [csvText, setCsvText] = useState("");
  const [search, setSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [editingProductCode, setEditingProductCode] = useState<string | null>(null);

  async function loadProducts() {
    try {
      setError(null);
      const data = await apiRequest<Product[]>("/products");
      setProducts(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load products");
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) {
      return products;
    }

    return products.filter((product) => {
      return (
        product.product_code.toLowerCase().includes(query) ||
        product.display_name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.sub_category.toLowerCase().includes(query)
      );
    });
  }, [products, search]);

  async function submitProduct() {
    try {
      setIsSubmitting(true);
      setError(null);

      await apiRequest("/products", {
        method: "POST",
        body: JSON.stringify({
          productCode: form.productCode,
          category: form.category,
          subCategory: form.subCategory,
          displayName: form.displayName,
          unitType: form.unitType,
          netWeight: form.netWeight,
          storageType: form.storageType,
          originCountry: form.originCountry,
          buyPrice: asNumber(form.buyPrice),
          basePrice: asNumber(form.basePrice),
          marginPercent: asNumber(form.marginPercent),
          barcode: form.barcode || undefined,
          hsCode: form.hsCode || undefined,
          remarks: form.remarks || undefined,
          names: {
            kr: form.nameKr || undefined,
            en: form.nameEn || undefined,
            id: form.nameId || undefined
          }
        })
      });

      setForm(initialForm);
      setEditingProductCode(null);
      setIsProductModalOpen(false);
      await loadProducts();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to save product");
    } finally {
      setIsSubmitting(false);
    }
  }

  function openCreateProductModal() {
    setForm(initialForm);
    setEditingProductCode(null);
    setIsProductModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    setForm({
      productCode: product.product_code,
      category: product.category,
      subCategory: product.sub_category,
      displayName: product.display_name,
      unitType: product.unit_type,
      netWeight: product.net_weight,
      storageType: product.storage_type,
      originCountry: product.origin_country,
      buyPrice: product.buy_price != null ? String(product.buy_price) : "",
      basePrice: product.base_price != null ? String(product.base_price) : "",
      marginPercent: product.margin_percent != null ? String(product.margin_percent) : "",
      barcode: product.barcode ?? "",
      hsCode: product.hs_code ?? "",
      remarks: product.remarks ?? "",
      nameKr: product.name_kr ?? "",
      nameEn: product.name_en ?? "",
      nameId: product.name_id ?? ""
    });
    setEditingProductCode(product.product_code);
    setIsProductModalOpen(true);
  }

  async function deleteProduct(productCode: string) {
    const confirmed = window.confirm(`Delete product ${productCode}? This cannot be undone.`);
    if (!confirmed) {
      return;
    }

    try {
      setError(null);
      await apiRequest(`/products/${encodeURIComponent(productCode)}`, {
        method: "DELETE"
      });
      await loadProducts();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete product");
    }
  }

  async function importCsv() {
    try {
      setIsSubmitting(true);
      setError(null);

      await apiRequest("/import/csv", {
        method: "POST",
        body: JSON.stringify({ csv: csvText })
      });

      setCsvText("");
      setIsImportModalOpen(false);
      await loadProducts();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Failed to import CSV");
    } finally {
      setIsSubmitting(false);
    }
  }

  const avgMargin =
    products.filter((item) => typeof item.margin_percent === "number").reduce((sum, item) => sum + Number(item.margin_percent ?? 0), 0) /
      Math.max(products.filter((item) => typeof item.margin_percent === "number").length, 1);

  return (
    <div className="space-y-6 pb-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Product Management</h2>
            <p className="mt-1 text-sm text-slate-500">Manage product master data, pricing, and CSV onboarding.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Import CSV
            </button>
            <button
              onClick={openCreateProductModal}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Add Product
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Total Products</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{products.length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">With Pricing</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{products.filter((item) => item.base_price != null).length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Average Margin</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{Number.isFinite(avgMargin) ? `${avgMargin.toFixed(1)}%` : "0%"}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-base font-semibold">Products</h3>
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-xs"
            placeholder="Search by code, name, category"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {error ? <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Code</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Name</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Category</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Buy</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Base</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Margin</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((product) => (
                <tr key={product.product_code} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-800">{product.product_code}</td>
                  <td className="px-3 py-2">{product.display_name}</td>
                  <td className="px-3 py-2">{product.category} / {product.sub_category}</td>
                  <td className="px-3 py-2">{product.buy_price != null ? product.buy_price.toFixed(2) : "-"}</td>
                  <td className="px-3 py-2">{product.base_price != null ? product.base_price.toFixed(2) : "-"}</td>
                  <td className="px-3 py-2">
                    {product.margin_percent != null ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                        {product.margin_percent.toFixed(2)}%
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditProductModal(product)}
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => void deleteProduct(product.product_code)}
                        className="rounded-md border border-rose-200 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        isOpen={isProductModalOpen}
        title={editingProductCode ? `Edit Product ${editingProductCode}` : "Create Product"}
        onClose={() => setIsProductModalOpen(false)}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Product Code" value={form.productCode} onChange={(event) => setForm({ ...form, productCode: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Display Name" value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Sub Category" value={form.subCategory} onChange={(event) => setForm({ ...form, subCategory: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Unit Type" value={form.unitType} onChange={(event) => setForm({ ...form, unitType: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Net Weight" value={form.netWeight} onChange={(event) => setForm({ ...form, netWeight: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Storage Type" value={form.storageType} onChange={(event) => setForm({ ...form, storageType: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Origin Country" value={form.originCountry} onChange={(event) => setForm({ ...form, originCountry: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Buy Price" value={form.buyPrice} onChange={(event) => setForm({ ...form, buyPrice: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Base Price" value={form.basePrice} onChange={(event) => setForm({ ...form, basePrice: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Margin (%)" value={form.marginPercent} onChange={(event) => setForm({ ...form, marginPercent: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Barcode" value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Name KR" value={form.nameKr} onChange={(event) => setForm({ ...form, nameKr: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Name EN" value={form.nameEn} onChange={(event) => setForm({ ...form, nameEn: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Name ID" value={form.nameId} onChange={(event) => setForm({ ...form, nameId: event.target.value })} />
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="HS Code" value={form.hsCode} onChange={(event) => setForm({ ...form, hsCode: event.target.value })} />
        </div>
        <textarea
          className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          rows={3}
          placeholder="Remarks"
          value={form.remarks}
          onChange={(event) => setForm({ ...form, remarks: event.target.value })}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            onClick={() => {
              setIsProductModalOpen(false);
              setEditingProductCode(null);
            }}
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
            disabled={isSubmitting || !form.productCode || !form.category || !form.subCategory}
            onClick={submitProduct}
          >
            {editingProductCode ? "Update Product" : "Save Product"}
          </button>
        </div>
      </Modal>

      <Modal isOpen={isImportModalOpen} title="Import Products from CSV" onClose={() => setIsImportModalOpen(false)}>
        <p className="mb-2 text-sm text-slate-500">Paste CSV content including price columns to import products and stock.</p>
        <textarea
          rows={12}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm outline-none focus:border-slate-500"
          placeholder="Paste CSV content"
          value={csvText}
          onChange={(event) => setCsvText(event.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            onClick={() => setIsImportModalOpen(false)}
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
            disabled={isSubmitting || !csvText.trim()}
            onClick={importCsv}
          >
            Import
          </button>
        </div>
      </Modal>
    </div>
  );
}
