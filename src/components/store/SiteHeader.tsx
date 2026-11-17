import { Link } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";

export function SiteHeader() {
  const { items } = useCart();
  const count = items.reduce((a, i) => a + i.quantity, 0);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="font-display text-2xl font-semibold tracking-tight">Imprint<span className="text-primary">.</span>Works</Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link to="/" className="hover:text-primary">Shop</Link>
          <Link to="/cart" className="relative flex items-center gap-1 hover:text-primary" aria-label="Cart">
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{count}</span>}
          </Link>
        </nav>
      </div>
    </header>
  );
}
