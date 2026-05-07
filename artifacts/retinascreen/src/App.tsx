import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import NotFound from "@/pages/not-found";
import Splash from "@/pages/splash";
import AuthPage from "@/pages/auth";
import DashboardOverview from "@/pages/dashboard/overview";
import DashboardAnalysis from "@/pages/dashboard/analysis";
import DashboardHistory from "@/pages/dashboard/history";
import DashboardProfile from "@/pages/dashboard/profile";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Splash} />
      <Route path="/auth" component={AuthPage} />
      
      {/* Dashboard Routes */}
      <Route path="/dashboard">
        <DashboardLayout>
          <DashboardOverview />
        </DashboardLayout>
      </Route>
      <Route path="/dashboard/overview">
        <DashboardLayout>
          <DashboardOverview />
        </DashboardLayout>
      </Route>
      <Route path="/dashboard/analysis">
        <DashboardLayout>
          <DashboardAnalysis />
        </DashboardLayout>
      </Route>
      <Route path="/dashboard/history">
        <DashboardLayout>
          <DashboardHistory />
        </DashboardLayout>
      </Route>
      <Route path="/dashboard/profile">
        <DashboardLayout>
          <DashboardProfile />
        </DashboardLayout>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
        </AuthProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
