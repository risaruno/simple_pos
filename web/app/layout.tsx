import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Ware POS",
  description: "Product management and POS"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-6 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Ware Platform</h1>
                <p className="text-sm text-slate-500">Products, inventory, and POS operations</p>
              </div>
              <nav className="flex flex-wrap gap-2">
                <Link
                  href="/products"
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Products
                </Link>
                <Link
                  href="/inventory"
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Inventory
                </Link>
                <Link
                  href="/pos"
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  POS
                </Link>
              </nav>
            </div>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}
