import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { SignIn, SignUp } from '@clerk/clerk-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Trophy, Loader2, User, Shield } from "lucide-react";
import { PENDING_ROLE_STORAGE_KEY, useAuth, UserRole } from '@/contexts/AuthContext';

export default function Login() {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>('participant');

  const { user, userRole, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/dashboard';

  // Persist role choice prior to Clerk sign-up so AuthProvider syncs it cleanly
  useEffect(() => {
    if (activeTab === 'signup') {
      localStorage.setItem(PENDING_ROLE_STORAGE_KEY, selectedRole);
    }
  }, [activeTab, selectedRole]);

  // Redirect if already authenticated
  useEffect(() => {
    if (user && !loading && userRole) {
      if (userRole === 'participant') {
        navigate('/leaderboards', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    }
  }, [user, userRole, loading, navigate, from]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5 p-4">
      <div className="w-full max-w-md space-y-6 animate-fade-in">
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

        {/* Auth Card */}
        <Card className="shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl text-center">Welcome</CardTitle>
            <CardDescription className="text-center">
              Sign in to your account or create a new one
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'login' | 'signup')}>
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              {/* Login Tab */}
              <TabsContent value="login" className="flex justify-center">
                <SignIn
                  routing="virtual"
                  fallbackRedirectUrl="/dashboard"
                  appearance={{
                    elements: {
                      rootBox: "w-full",
                      card: "shadow-none border-0 p-0 bg-transparent w-full",
                      headerTitle: "hidden",
                      headerSubtitle: "hidden",
                      footer: "hidden",
                    },
                  }}
                />
              </TabsContent>

              {/* Sign Up Tab */}
              <TabsContent value="signup" className="space-y-4">
                <div className="space-y-3">
                  <Label>Account Type</Label>
                  <RadioGroup
                    value={selectedRole}
                    onValueChange={(value) => setSelectedRole(value as UserRole)}
                    className="grid grid-cols-2 gap-4"
                  >
                    <div>
                      <RadioGroupItem
                        value="organizer"
                        id="role-organizer"
                        className="peer sr-only"
                      />
                      <Label
                        htmlFor="role-organizer"
                        className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-popover p-4 hover:bg-accent/50 hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                      >
                        <Shield className="mb-2 h-6 w-6" />
                        <span className="text-sm font-medium">Organizer</span>
                        <span className="text-xs text-muted-foreground text-center mt-1">
                          Create &amp; manage tournaments
                        </span>
                      </Label>
                    </div>
                    <div>
                      <RadioGroupItem
                        value="participant"
                        id="role-participant"
                        className="peer sr-only"
                      />
                      <Label
                        htmlFor="role-participant"
                        className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-popover p-4 hover:bg-accent/50 hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                      >
                        <User className="mb-2 h-6 w-6" />
                        <span className="text-sm font-medium">Participant</span>
                        <span className="text-xs text-muted-foreground text-center mt-1">
                          Join &amp; compete in tournaments
                        </span>
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="flex justify-center">
                  <SignUp
                    routing="virtual"
                    fallbackRedirectUrl={selectedRole === 'organizer' ? '/dashboard' : '/leaderboards'}
                    appearance={{
                      elements: {
                        rootBox: "w-full",
                        card: "shadow-none border-0 p-0 bg-transparent w-full",
                        headerTitle: "hidden",
                        headerSubtitle: "hidden",
                        footer: "hidden",
                      },
                    }}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          © 2024 TennisOnTable. All rights reserved.
        </p>
      </div>
    </div>
  );
}
