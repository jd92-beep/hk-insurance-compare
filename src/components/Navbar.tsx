import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Heart, Menu, Scale, Search, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";
import { useCategories } from "@/providers/InsuranceDataProvider";
import { useCompare } from "@/providers/CompareProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useSearch } from "@/providers/SearchProvider";

const links = [
  ["/categories", "保險類別"],
  ["/insurers", "保險公司"],
  ["/vhis", "自願醫保名單"],
  ["/guides", "投保指南"],
  ["/documents", "PDF 中心"],
  ["/about", "關於數據"],
] as const;

function Categories({ inPopover = false }: { inPopover?: boolean }) {
  const categories = useCategories();
  return (
    <div className="grid grid-cols-2 gap-x-3">
      {categories.map(c => {
        const link = (
          <NavLink className="flex min-h-11 items-center rounded-lg px-2 text-sm hover:bg-paper-2 aria-[current]:text-jade"
            to={"/category/" + c.id} key={c.id}>{c.name_zh}</NavLink>
        );
        return inPopover ? <Popover.Close key={c.id} asChild>{link}</Popover.Close> : link;
      })}
    </div>
  );
}

const iconLink = "relative inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-white/65";
function Count({ value }: { value: number }) {
  if (!value) return null;
  return <span className="absolute right-0 top-0 min-w-5 rounded-full bg-red px-1 text-[13px] font-bold leading-5 text-white">{value}</span>;
}

export default function Navbar() {
  const { pathname } = useLocation();
  const { items } = useCompare();
  const { count } = useFavorites();
  const { openSearch } = useSearch();
  const [drawer, setDrawer] = useState(false);
  const menuNavigation = useRef(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header data-over-scene={!scrolled && pathname === "/"} className={"sticky top-0 z-50 h-16 " +
      (scrolled ? "border-b border-line bg-white shadow-sm" : pathname === "/" ? "bg-transparent" : "bg-paper")}>
      <div className="site-container-wide flex h-full items-center justify-between">
        <Link to="/" aria-label="保險明選首頁" className="flex shrink-0 items-center gap-1.5 text-xl font-black tracking-tight sm:text-2xl">
          <img src="/brand/logo-mark-sm.png" width={40} height={40} alt="" className="size-8 sm:size-10" />
          保險明選
        </Link>
        <nav className="hidden h-full items-center gap-5 text-sm font-semibold min-[1060px]:flex xl:gap-8 xl:text-base" aria-label="主導航">
          {links.map(([to, name]) => (
            <div key={to} className="flex h-full items-center">
              <NavLink to={to} className="inline-flex h-full items-center border-b-[3px] border-transparent pt-[3px] hover:text-jade aria-[current]:border-jade aria-[current]:text-jade">{name}</NavLink>
              {to === "/categories" && (
                <Popover.Root>
                  <Popover.Trigger aria-label="展開保險類別" className="grid h-11 w-7 place-items-center rounded-lg hover:text-jade data-[state=open]:rotate-180">
                    <ChevronDown size={16} />
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content align="start" sideOffset={9} collisionPadding={12} aria-label="保險類別" className="z-[75] max-h-[70dvh] w-[26rem] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lift">
                      <Categories inPopover />
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              )}
            </div>
          ))}
        </nav>
        <div className="flex items-center sm:gap-1">
          <button type="button" className={iconLink} onClick={openSearch} aria-label="全域搜尋（⌘K）"><Search size={20} /></button>
          <Link to="/favorites" className={iconLink + " max-[365px]:hidden"} aria-label={`我的最愛（已收藏 ${count} 份產品）`}>
            <Heart size={20} /><Count value={count} />
          </Link>
          <Link to="/compare" aria-label={`比較托盤（已選 ${items.length} 份產品）`}
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-jade font-bold text-white transition-colors hover:bg-[#005449] sm:ml-2 sm:px-4">
            <Scale size={20} /><span className="hidden sm:inline">比較工具</span><Count value={items.length} />
          </Link>
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger className={iconLink + " min-[1060px]:hidden"} aria-label="開啟選單"><Menu size={22} /></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-[75] bg-ink/45" />
              <Dialog.Content className="fixed inset-y-0 right-0 z-[76] w-full max-w-sm overflow-y-auto bg-paper px-6 pb-12" aria-describedby={undefined}
                onCloseAutoFocus={event => { if (menuNavigation.current) { event.preventDefault(); menuNavigation.current = false; } }}>
                <div className="flex h-16 items-center justify-between">
                  <Dialog.Title className="text-xl font-extrabold">保險明選</Dialog.Title>
                  <Dialog.Close className={iconLink} aria-label="關閉選單"><X /></Dialog.Close>
                </div>
                <nav aria-label="流動導航" onClick={event => {
                  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
                  if (!link) return;
                  const destination = new URL(link.href, window.location.href);
                  const navigateHere = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
                    !link.hasAttribute("download") && (!link.target || link.target === "_self") &&
                    destination.origin === window.location.origin && destination.pathname !== pathname && !destination.hash;
                  if (navigateHere) {
                    menuNavigation.current = true;
                    const menu = link.closest('[role="dialog"]');
                    requestAnimationFrame(() => requestAnimationFrame(() => {
                      if (window.location.pathname !== destination.pathname || document.querySelector('[role="dialog"][data-state="open"]')) return;
                      const active = document.activeElement;
                      if (active && active !== document.body && !menu?.contains(active)) return;
                      document.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true });
                    }));
                  }
                  setDrawer(false);
                }}>
                  {[["/", "首頁"], ...links, ["/compare", "比較工具"], ["/favorites", "我的最愛"], ["/data-quality", "資料核查"]].map(([to, name]) => (
                    <div key={to} className="border-b">
                      <NavLink to={to} className="block py-3 font-bold aria-[current]:text-jade">{name}</NavLink>
                      {to === "/categories" && <Categories />}
                    </div>
                  ))}
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
