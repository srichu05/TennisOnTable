import { Button } from "@/components/ui/button";
import { Trophy, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function Login() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5 p-4">
      <div className="w-full max-w-md space-y-8 animate-fade-in">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-4">
            <Trophy className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">TennisOnTable</h1>
          <p className="text-muted-foreground mt-2">
            Professional Tournament Management
          </p>
        </div>

        {/* Coming Soon Card */}
        <div className="bg-card rounded-xl border shadow-lg p-8 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold">Authentication Coming Soon</h2>
            <p className="text-sm text-muted-foreground">
              Full authentication with organizer and participant roles will be implemented in Phase 4.
            </p>
          </div>

          <div className="space-y-3">
            <Button asChild className="w-full">
              <Link to="/dashboard">
                Continue as Organizer
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link to="/leaderboards">
                Continue as Participant
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          © 2024 TennisOnTable. All rights reserved.
        </p>
      </div>
    </div>
  );
}
