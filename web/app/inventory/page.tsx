"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiRequest } from "@/lib/api";

type Balance = {
  product_code: string;
  quantity_box: number;
  quantity_ea: number;
  updated_at: string;
};

export default function InventoryPage() {
  const [balances, setBalances] = useState<Balance[]>([]);
  const [editingBalance, setEditingBalance] = useState<Balance | null>(null);
  const [exactEa, setExactEa] = useState("0");
  const [exactBox, setExactBox] = useState("0");
  const [reason, setReason] = useState("Set exact stock");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);

  async function loadData() {
    try {
      setError(null);
      const inventoryData = await apiRequest<Balance[]>("/inventory/balances");
      setBalances(inventoryData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load inventory");
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const filteredRows = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) {
      return balances;
    }

    return balances.filter((item) => item.product_code.toLowerCase().includes(query));
  }, [balances, filter]);

  function openEditModal(balance: Balance) {
    setEditingBalance(balance);
    setExactEa(String(balance.quantity_ea));
    setExactBox(String(balance.quantity_box));
    setReason("Set exact stock");
    setIsAdjustModalOpen(true);
  }

  async function saveExactStock() {
    if (!editingBalance) {
      return;
    }

    try {
      setError(null);

      const targetEa = Number(exactEa);
      const targetBox = Number(exactBox);
      const deltaEa = targetEa - editingBalance.quantity_ea;
      const deltaBox = targetBox - editingBalance.quantity_box;

      await apiRequest("/inventory/adjust", {
        method: "POST",
        body: JSON.stringify({
          productCode: editingBalance.product_code,
          quantityEaDelta: deltaEa,
          quantityBoxDelta: deltaBox,
          reason
        })
      });

      setEditingBalance(null);
      setIsAdjustModalOpen(false);
      await loadData();
    } catch (adjustError) {
      setError(adjustError instanceof Error ? adjustError.message : "Failed to adjust stock");
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold">Inventory Management</h2>
          <p className="mt-1 text-sm text-slate-500">Use Edit on each row to set exact Box/EA stock values.</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Tracked Products</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{balances.length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Total Box Stock</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{balances.reduce((sum, item) => sum + item.quantity_box, 0)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Total EA Stock</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{balances.reduce((sum, item) => sum + item.quantity_ea, 0)}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-base font-semibold">Current Inventory</h3>
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:max-w-xs"
            placeholder="Filter by product code"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>

        {error ? <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Product</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Box</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">EA</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Updated</th>
                <th className="px-3 py-2 text-left font-medium text-slate-600">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((balance) => (
                <tr key={balance.product_code} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-800">{balance.product_code}</td>
                  <td className="px-3 py-2">{balance.quantity_box}</td>
                  <td className="px-3 py-2">{balance.quantity_ea}</td>
                  <td className="px-3 py-2 text-slate-600">{new Date(balance.updated_at).toLocaleString()}</td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => openEditModal(balance)}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        isOpen={isAdjustModalOpen}
        title={editingBalance ? `Edit Stock: ${editingBalance.product_code}` : "Edit Stock"}
        onClose={() => setIsAdjustModalOpen(false)}
        widthClassName="max-w-xl"
      >
        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">Product</label>
          <input
            readOnly
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
            value={editingBalance?.product_code ?? ""}
          />

          {editingBalance ? (
            <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
              Current: Box {editingBalance.quantity_box} / EA {editingBalance.quantity_ea}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Exact EA Stock</label>
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={exactEa}
                onChange={(event) => setExactEa(event.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Exact Box Stock</label>
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={exactBox}
                onChange={(event) => setExactBox(event.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Reason</label>
            <input
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setIsAdjustModalOpen(false)}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={saveExactStock}
            disabled={!editingBalance}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            Save Stock
          </button>
        </div>
      </Modal>
    </div>
  );
}
