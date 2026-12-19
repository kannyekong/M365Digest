import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LayoutPanelTop, GraduationCap, Users, Award, Dock, UserStar,
  Presentation, Newspaper, ChevronDown, NotepadTextDashed,
} from "lucide-react";

interface AcademyModuleNavProps {
  current: "Overview" | "Programs" | "Registrations" | "Certificates" | "Categories" | "Templates" | "Sessions" | "" | "Instructors" | "Newsroom";
}
type NavKey = AcademyModuleNavProps["current"];
interface NavChild { key: NavKey; label: string; href: string; icon: React.ElementType; }
interface NavItem { key: string; label: string; href?: string; icon: React.ElementType; children?: NavChild[]; }

const items: NavItem[] = [
  { key: "Overview", label: "Overview", href: "/admin/academy", icon: LayoutPanelTop },
  { key: "Programs", label: "Programs", href: "/admin/academy/programs", icon: GraduationCap },
  { key: "Registrations", label: "Registrations", href: "/admin/academy/registrations", icon: Users },
  {
    key: "Certificates", label: "Certificates", icon: Award,
    children: [
      { key: "Certificates", label: "Issued Certificates", href: "/admin/academy/certificates", icon: Award },
      { key: "Templates", label: "Certificate Templates", href: "/admin/academy/certificate-templates", icon: NotepadTextDashed },
    ],
  },
  { key: "Categories", label: "Categories", href: "/admin/academy/categories", icon: Dock },
  { key: "Instructors", label: "Instructors", href: "/admin/bootcamp/instructors", icon: UserStar },
  { key: "Newsroom", label: "Newsroom", href: "/admin/academy/newsroom", icon: Newspaper },
  { key: "Sessions", label: "Sessions", href: "/admin/academy/livesessions", icon: Presentation },
];

/* Render compact Academy navigation with a grouped Certificates dropdown. */
export default function AcademyModuleNav({ current }: AcademyModuleNavProps) {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  /* Close the dropdown when an administrator clicks outside the navigation. */
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (navRef.current?.contains(event.target as Node) || menuRef.current?.contains(event.target as Node)) return;\n      setOpenDropdown(null);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  /* Toggle a navigation dropdown without changing the current page. */
  function toggleDropdown(key: string) {
    if (openDropdown === key) {
      setOpenDropdown(null);
      return;
    }

    /* Read the trigger position only after a user interaction in the browser. */
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setMenuPosition({
        top: rect.bottom + 8,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 248)),
      });
    }
    setOpenDropdown(key);
  }

  return (
    <nav aria-label="Academy navigation" className="relative w-full min-w-0 max-w-full">
      <div ref={navRef} className="flex w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-sm [scrollbar-width:thin] dark:border-slate-800 dark:bg-slate-950">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.key === current || item.children?.some((child) => child.key === current) === true;
          const isOpen = openDropdown === item.key;

          if (!item.children?.length && item.href) {
            return <a key={item.key} href={item.href} aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${active ? "bg-primary text-white dark:bg-white dark:text-slate-950" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"}`}>
              <Icon size={16} />{item.label}
            </a>;
          }

          return <div key={item.key} className="relative">
            <button ref={item.key === "Certificates" ? triggerRef : undefined} type="button" onClick={() => toggleDropdown(item.key)} aria-expanded={isOpen} aria-haspopup="menu"
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${active ? "bg-primary text-white dark:bg-white dark:text-slate-950" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"}`}>
              <Icon size={16} />{item.label}<ChevronDown size={14} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && typeof document !== "undefined" && createPortal(
              <div ref={menuRef} role="menu" style={{ position: "fixed", top: menuPosition.top, left: menuPosition.left, zIndex: 9999 }} className="w-60 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-950">
                {item.children?.map((child) => {
                  const ChildIcon = child.icon;
                  const childActive = child.key === current;
                  return <a key={child.href} href={child.href} role="menuitem" aria-current={childActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${childActive ? "bg-primary/10 text-primary dark:bg-white/10 dark:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"}`}>
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${childActive ? "bg-primary/10 text-primary" : "bg-blue-500 text-white"}`}><ChildIcon size={15} /></span>
                    {child.label}
                  </a>;
                })}
              </div>,
              document.body
            )}
          </div>;
        })}
      </div>
    </nav>
  );
}
