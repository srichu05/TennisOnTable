import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { SignIn, SignUp } from '@clerk/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Trophy, Loader2, User, Shield, Eye, Tv, ArrowRight } from "lucide-react";
import { useAuth, UserRole } from '@/contexts/AuthContext';
import {
  getOrganizerRequestIntent,
  setOrganizerRequestIntent,
} from '@/hooks/useOrganizerApprovals';
import {
  SPECTATOR_FIELD_MAX_LENGTH,
  clearSpectatorProfile,
  formatSpectatorBadge,
  loadSpectatorProfile,
  saveSpectatorProfile,
} from '@/lib/spectator';

const clerkAppearance = {
  variables: {
    colorPrimary: "hsl(221, 83%, 40%)",
    borderRadius: "0.5rem",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: "!w-full",
    cardBox: "!w-full !max-w-none !shadow-none !border-0 !rounded-none !bg-transparent !overflow-visible",
    card: "!w-full !max-w-none !shadow-none !border-0 !rounded-none !bg-transparent !p-0 !gap-4",
    header: "!hidden",
    headerTitle: "!hidden",
    headerSubtitle: "!hidden",
    main: "!w-full !gap-4",
    form: "!w-full !gap-4",
    socialButtonsRoot: "!w-full",
    socialButtons: "!w-full",
    socialButtonsBlockButton: "!w-full",
    dividerRow: "!w-full !my-1",
    formButtonPrimary: "!w-full",
    footer: "!hidden",
  },
};

export default function Login() {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>(() =>
    getOrganizerRequestIntent() ? 'organizer' : 'participant'
  );
  const [requestOrganizerAccess, setRequestOrganizerAccess] = useState<boolean>(() =>
    getOrganizerRequestIntent()
  );
  const [spectatorUnit, setSpectatorUnit] = useState(() => loadSpectatorProfile().unit ?? '');
  const [spectatorName, setSpectatorName] = useState(() => loadSpectatorProfile().name ?? '');
  const [savedProfileBadge, setSavedProfileBadge] = useState<string | null>(() =>
    formatSpectatorBadge(loadSpectatorProfile())
  );

  const { user, userRole, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/dashboard';

  // Redirect if already authenticated
  useEffect(() => {
    if (user && !loading && userRole) {
      if (userRole === 'participant') {
        navigate('/participant', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    }
  }, [user, userRole, loading, navigate, from]);

  const handleRoleChange = (value: string) => {
    const nextRole = value as UserRole;
    setSelectedRole(nextRole);
    const shouldRequest = nextRole === 'organizer';
    setRequestOrganizerAccess(shouldRequest);
    setOrganizerRequestIntent(shouldRequest);
  };

  const handleRequestCheckboxChange = (checked: boolean | 'indeterminate') => {
    const nextChecked = checked === true;
    setRequestOrganizerAccess(nextChecked);
    setOrganizerRequestIntent(nextChecked);
  };

  const handleSpectatorEnter = (event: React.FormEvent) => {
    event.preventDefault();
    const saved = saveSpectatorProfile({
      unit: spectatorUnit,
      name: spectatorName,
    });
    setSavedProfileBadge(formatSpectatorBadge(saved));
    navigate('/watch');
  };

  const handleClearSpectator = () => {
    clearSpectatorProfile();
    setSpectatorUnit('');
    setSpectatorName('');
    setSavedProfileBadge(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5 p-4 py-8">
      <div className="w-full max-w-4xl space-y-6 animate-fade-in">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-4">
            <Trophy className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">TennisOnTable</h1>
          <p className="text-muted-foreground mt-2">
            Professional Tournament Management &amp; Live Viewing
          </p>
        </div>

        {/* Two-column entry boundary: Clerk Auth (left) vs Unauthenticated Spectator (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Organizer & Participant Auth Card (Clerk) */}
          <Card className="shadow-lg lg:col-span-7">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-2xl text-center">Welcome</CardTitle>
              <CardDescription className="text-center">
                Sign in as Organizer or Participant
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading sign-in...</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-3">
                    <Label>Account Type</Label>
                    <RadioGroup
                      value={selectedRole}
                      onValueChange={handleRoleChange}
                      className="grid grid-cols-2 gap-3"
                    >
                      <div className="flex">
                        <RadioGroupItem
                          value="organizer"
                          id="role-organizer"
                          className="peer sr-only"
                        />
                        <Label
                          htmlFor="role-organizer"
                          className={`flex flex-1 flex-col items-center justify-start rounded-lg border-2 bg-popover p-4 hover:bg-muted/60 cursor-pointer transition-colors ${
                            selectedRole === 'organizer'
                              ? 'border-primary bg-primary/5'
                              : 'border-muted'
                          }`}
                        >
                          <Shield className="mb-2 h-5 w-5 shrink-0" />
                          <span className="text-sm font-medium">Organizer</span>
                          <span className="text-xs text-muted-foreground text-center mt-1 leading-relaxed">
                            Tournament access requires administrator approval
                          </span>
                        </Label>
                      </div>
                      <div className="flex">
                        <RadioGroupItem
                          value="participant"
                          id="role-participant"
                          className="peer sr-only"
                        />
                        <Label
                          htmlFor="role-participant"
                          className={`flex flex-1 flex-col items-center justify-start rounded-lg border-2 bg-popover p-4 hover:bg-muted/60 cursor-pointer transition-colors ${
                            selectedRole === 'participant'
                              ? 'border-primary bg-primary/5'
                              : 'border-muted'
                          }`}
                        >
                          <User className="mb-2 h-5 w-5 shrink-0" />
                          <span className="text-sm font-medium">Participant</span>
                          <span className="text-xs text-muted-foreground text-center mt-1 leading-relaxed">
                            Join &amp; compete in tournaments
                          </span>
                        </Label>
                      </div>
                    </RadioGroup>

                    <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3">
                      <Checkbox
                        id="request-organizer-after-signin"
                        checked={requestOrganizerAccess}
                        onCheckedChange={handleRequestCheckboxChange}
                        className="mt-0.5"
                      />
                      <div className="space-y-0.5 leading-tight">
                        <Label
                          htmlFor="request-organizer-after-signin"
                          className="text-sm font-medium cursor-pointer"
                        >
                          Request Organizer Access after signing in
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          New accounts remain Participants until approved by the Master Organizer.
                        </p>
                      </div>
                    </div>
                  </div>

                  <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'login' | 'signup')}>
                    <TabsList className="grid w-full grid-cols-2 mb-6">
                      <TabsTrigger value="login">Login</TabsTrigger>
                      <TabsTrigger value="signup">Sign Up</TabsTrigger>
                    </TabsList>

                    {/* Login Tab */}
                    <TabsContent value="login" className="mt-0 pt-1 w-full">
                      <SignIn
                        routing="hash"
                        fallbackRedirectUrl="/dashboard"
                        appearance={clerkAppearance}
                      />
                    </TabsContent>

                    {/* Sign Up Tab */}
                    <TabsContent value="signup" className="mt-0 w-full">
                      <div className="w-full pt-1">
                        <SignUp
                          routing="hash"
                          fallbackRedirectUrl={selectedRole === 'organizer' ? '/dashboard' : '/participant'}
                          appearance={clerkAppearance}
                        />
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Public Spectator Entry Card (No Clerk / No Account Required) */}
          <Card className="shadow-lg border-primary/25 lg:col-span-5">
            <CardHeader className="space-y-2 pb-4">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Eye className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="text-xs font-medium">
                  No login required
                </Badge>
              </div>
              <CardTitle className="text-xl">Spectator (Watch Live)</CardTitle>
              <CardDescription>
                Follow live match scores, TT room video, fixtures, and standings right away.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {savedProfileBadge && (
                <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                  <span className="truncate text-muted-foreground">
                    Saved: <span className="font-medium text-foreground">{savedProfileBadge}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSpectator}
                    className="shrink-0 font-medium text-primary hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}

              <form onSubmit={handleSpectatorEnter} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="spectator-unit">
                    Flat / House / Building No.{' '}
                    <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    id="spectator-unit"
                    placeholder="e.g., B-402"
                    maxLength={SPECTATOR_FIELD_MAX_LENGTH}
                    value={spectatorUnit}
                    onChange={(event) => setSpectatorUnit(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="spectator-name">
                    Name{' '}
                    <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    id="spectator-name"
                    placeholder="e.g., Rahul"
                    maxLength={SPECTATOR_FIELD_MAX_LENGTH}
                    value={spectatorName}
                    onChange={(event) => setSpectatorName(event.target.value)}
                  />
                </div>

                <Button type="submit" size="lg" className="w-full gap-2">
                  <Tv className="h-4 w-4" />
                  Watch Live
                </Button>
              </form>

              <div className="text-center pt-1">
                <Link
                  to="/watch"
                  className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
                >
                  Skip &amp; Watch Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          © 2024 TennisOnTable. All rights reserved.
        </p>
      </div>
    </div>
  );
}
