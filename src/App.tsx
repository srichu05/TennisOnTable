import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

// Lazy load pages for better code splitting
const Login = lazy(() => import("./pages/Login"));
const WatchHub = lazy(() => import("./pages/WatchHub"));
const SpectatorView = lazy(() => import("./pages/SpectatorView"));
const PublicPlayerProfile = lazy(() => import("./pages/PublicPlayerProfile"));
const MyAnalytics = lazy(() => import("./pages/MyAnalytics"));
const TvMode = lazy(() => import("./pages/TvMode"));
const Tournaments = lazy(() => import("./pages/Tournaments"));
const ParticipantDashboard = lazy(() => import("./pages/ParticipantDashboard"));
const CreateTournament = lazy(() => import("./pages/CreateTournament"));
const TournamentDetails = lazy(() => import("./pages/TournamentDetails"));
const TournamentFixtures = lazy(() => import("./pages/TournamentFixtures"));
const Participants = lazy(() => import("./pages/Participants"));
const AddParticipant = lazy(() => import("./pages/AddParticipant"));
const ParticipantProfile = lazy(() => import("./pages/ParticipantProfile"));
const Teams = lazy(() => import("./pages/Teams"));
const TeamDetails = lazy(() => import("./pages/TeamDetails"));
const LiveMatch = lazy(() => import("./pages/LiveMatch"));
const MatchHistory = lazy(() => import("./pages/MatchHistory"));
const Leaderboards = lazy(() => import("./pages/Leaderboards"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RoleHomeRedirect() {
  const { userRole } = useAuth();
  return <Navigate to={userRole === "organizer" ? "/tournaments" : "/participant"} replace />;
}

// Loading fallback component
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen bg-background">
    <div className="flex flex-col items-center gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-muted-foreground">Loading...</p>
    </div>
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/watch" element={<WatchHub />} />
              <Route path="/watch/:tournamentId" element={<SpectatorView />} />
              <Route path="/watch/players/:id" element={<PublicPlayerProfile />} />
              <Route path="/tv/:tournamentId" element={<TvMode />} />
              
              {/* Shared entry routes, routed to the user's role-specific workspace */}
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <RoleHomeRedirect />
                </ProtectedRoute>
              } />
              <Route path="/participant" element={
                <ProtectedRoute allowedRoles={['participant']}>
                  <ParticipantDashboard />
                </ProtectedRoute>
              } />

              {/* Organizer tournament workspace */}
              <Route path="/tournaments" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <Tournaments />
                </ProtectedRoute>
              } />
              <Route path="/tournaments/create" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <CreateTournament />
                </ProtectedRoute>
              } />
              <Route path="/tournaments/:id" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <TournamentDetails />
                </ProtectedRoute>
              } />
              <Route path="/tournaments/:id/fixtures" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <TournamentFixtures />
                </ProtectedRoute>
              } />
              <Route path="/participants" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <Participants />
                </ProtectedRoute>
              } />
              <Route path="/participants/add" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <AddParticipant />
                </ProtectedRoute>
              } />
              <Route path="/participants/:id" element={
                <ProtectedRoute>
                  <ParticipantProfile />
                </ProtectedRoute>
              } />
              <Route path="/teams" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <Teams />
                </ProtectedRoute>
              } />
              <Route path="/teams/:id" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <TeamDetails />
                </ProtectedRoute>
              } />
              <Route path="/matches/:id" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <LiveMatch />
                </ProtectedRoute>
              } />
              <Route path="/matches/:id/history" element={
                <ProtectedRoute>
                  <MatchHistory />
                </ProtectedRoute>
              } />
              <Route path="/reports" element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <Reports />
                </ProtectedRoute>
              } />
              
              {/* Protected routes - All authenticated users */}
              <Route path="/leaderboards" element={
                <ProtectedRoute>
                  <Leaderboards />
                </ProtectedRoute>
              } />
              <Route path="/my-analytics" element={
                <ProtectedRoute>
                  <MyAnalytics />
                </ProtectedRoute>
              } />
              <Route path="/settings" element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              } />
              
              {/* 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
