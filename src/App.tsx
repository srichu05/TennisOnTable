import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Pages
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Tournaments from "./pages/Tournaments";
import CreateTournament from "./pages/CreateTournament";
import TournamentDetails from "./pages/TournamentDetails";
import TournamentFixtures from "./pages/TournamentFixtures";
import Participants from "./pages/Participants";
import AddParticipant from "./pages/AddParticipant";
import ParticipantProfile from "./pages/ParticipantProfile";
import Teams from "./pages/Teams";
import TeamDetails from "./pages/TeamDetails";
import LiveMatch from "./pages/LiveMatch";
import MatchHistory from "./pages/MatchHistory";
import Leaderboards from "./pages/Leaderboards";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Login />} />
            
            {/* Protected routes - Organizers only */}
            <Route path="/dashboard" element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <Dashboard />
              </ProtectedRoute>
            } />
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
              <ProtectedRoute allowedRoles={['organizer']}>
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
            <Route path="/settings" element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            } />
            
            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
