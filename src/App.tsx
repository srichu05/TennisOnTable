import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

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
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/tournaments/create" element={<CreateTournament />} />
          <Route path="/tournaments/:id" element={<TournamentDetails />} />
          <Route path="/tournaments/:id/fixtures" element={<TournamentFixtures />} />
          <Route path="/participants" element={<Participants />} />
          <Route path="/participants/add" element={<AddParticipant />} />
          <Route path="/participants/:id" element={<ParticipantProfile />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/teams/:id" element={<TeamDetails />} />
          <Route path="/matches/:id" element={<LiveMatch />} />
          <Route path="/matches/:id/history" element={<MatchHistory />} />
          <Route path="/leaderboards" element={<Leaderboards />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
