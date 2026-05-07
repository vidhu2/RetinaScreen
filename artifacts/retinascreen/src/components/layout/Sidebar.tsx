import { Link, useLocation } from "wouter";
import { Activity, History, LayoutDashboard, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

export function Sidebar() {
  const [location] = useLocation();
  const { logout } = useAuth();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined as unknown as void, {
      onSuccess: () => {
        logout();
      },
      onError: () => {
        logout(); // force logout on client even if server fails
      }
    });
  };

  const navItems = [
    { label: "Overview", icon: LayoutDashboard, href: "/dashboard/overview" },
    { label: "New Analysis", icon: Activity, href: "/dashboard/analysis" },
    { label: "History", icon: History, href: "/dashboard/history" },
    { label: "User Profile", icon: UserIcon, href: "/dashboard/profile" },
  ];

  return (
    <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col h-screen shrink-0 border-r border-sidebar-border hidden md:flex sticky top-0">
      <div className="p-6 flex items-center gap-3">
        <div className="bg-primary p-2 rounded-lg">
          <Activity className="h-6 w-6 text-primary-foreground" />
        </div>
        <span className="font-bold text-xl tracking-tight text-sidebar-foreground">RetinaScreen</span>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'}`}>
              <item.icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border mt-auto">
        <Button 
          variant="ghost" 
          className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50" 
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 mr-3" />
          Sign Out
        </Button>
      </div>
    </aside>
  );
}
