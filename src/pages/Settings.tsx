import { useEffect, useState } from "react";
import { useClerk } from "@clerk/react";
import { useLocation } from "react-router-dom";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  User,
  Bell,
  Settings as SettingsIcon,
  Shield,
  Keyboard,
  Moon,
  Sun,
  Palette,
  Download,
  Trash2,
  Check,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import {
  useDeleteAccount,
  useSettings,
  useUpdateSettings,
} from "@/hooks/useSettings";
import { apiFetch } from "@/lib/apiClient";
import { SkillLevel } from "@/types/database";
import { OrganizerApprovalsPanel } from "@/components/settings/OrganizerApprovalsPanel";
import { OrganizerAccessRequestCard } from "@/components/settings/OrganizerAccessRequestCard";
import { useOrganizerApprovalsList } from "@/hooks/useOrganizerApprovals";

export default function Settings() {
  const { toast } = useToast();
  const { user, userRole, isMasterOrganizer, isOrganizer } = useAuth();
  const { openUserProfile } = useClerk();
  const location = useLocation();
  const { data, isLoading } = useSettings();
  const { data: approvalsData } = useOrganizerApprovalsList(isMasterOrganizer);
  const updateSettings = useUpdateSettings();
  const deleteAccount = useDeleteAccount();

  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("tab") === "approvals" || location.hash === "#approvals") {
      return isMasterOrganizer ? "approvals" : "profile";
    }
    return "profile";
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if ((params.get("tab") === "approvals" || location.hash === "#approvals") && isMasterOrganizer) {
      setActiveTab("approvals");
    }
  }, [location.search, location.hash, isMasterOrganizer]);

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    skill_level: "intermediate" as SkillLevel,
  });

  const [notifications, setNotifications] = useState({
    matchReminders: true,
    scoreUpdates: true,
    tournamentUpdates: false,
    emailNotifications: true,
    pushNotifications: true,
  });

  const [defaults, setDefaults] = useState({
    pointsPerSet: "11" as "11" | "21",
    setsPerMatch: "5" as "3" | "5" | "7",
    defaultTournamentType: "singles" as "singles" | "doubles" | "teams",
  });

  const [appearance, setAppearance] = useState({
    theme: "system" as "light" | "dark" | "system",
    accentColor: "blue",
    compactMode: false,
  });

  const [shortcuts, setShortcuts] = useState({
    enableKeyboardShortcuts: true,
    soundEffects: true,
    vibration: true,
  });

  useEffect(() => {
    if (!data) return;
    setProfileForm({
      full_name: data.profile?.full_name || user?.fullName || "",
      email: data.profile?.email || user?.email || "",
      phone: data.profile?.phone || "",
      skill_level: data.settings?.skill_level || "intermediate",
    });
    if (data.settings?.notifications) {
      setNotifications(data.settings.notifications);
    }
    if (data.settings?.tournament_defaults) {
      setDefaults(data.settings.tournament_defaults);
    }
    if (data.settings?.appearance) {
      setAppearance(data.settings.appearance);
    }
    if (data.settings?.shortcuts) {
      setShortcuts(data.settings.shortcuts);
    }
  }, [data, user?.email, user?.fullName]);

  const handleSave = async () => {
    await updateSettings.mutateAsync({
      profile: {
        full_name: profileForm.full_name,
        email: profileForm.email,
        phone: profileForm.phone || null,
      },
      skill_level: profileForm.skill_level,
      notifications,
      tournament_defaults: defaults,
      appearance,
      shortcuts,
    });
  };

  const handleExportData = async () => {
    try {
      const exported = await apiFetch<Record<string, unknown>>("/api/settings/export");
      const blob = new Blob([JSON.stringify(exported, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tennisontable-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      toast({
        title: "Export Completed",
        description: "Your data export has been downloaded.",
      });
    } catch (err) {
      toast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "Could not export data",
        variant: "destructive",
      });
    }
  };

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
            <p className="text-muted-foreground">
              Manage your account and application preferences
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isMasterOrganizer && (
              <Badge className="bg-primary text-primary-foreground">
                Master Organizer
              </Badge>
            )}
            {userRole && !isMasterOrganizer && (
              <Badge variant={userRole === "organizer" ? "default" : "secondary"}>
                {userRole.charAt(0).toUpperCase() + userRole.slice(1)}
              </Badge>
            )}
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList
              className={`grid w-full ${
                isMasterOrganizer ? "grid-cols-5" : "grid-cols-4"
              }`}
            >
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
              <TabsTrigger value="preferences">Preferences</TabsTrigger>
              <TabsTrigger value="account">Account</TabsTrigger>
              {isMasterOrganizer && (
                <TabsTrigger value="approvals" className="gap-1.5">
                  <span>Approvals</span>
                  {approvalsData && approvalsData.pendingCount > 0 && (
                    <Badge className="h-5 px-1.5 text-[10px] bg-amber-600 text-white hover:bg-amber-600">
                      {approvalsData.pendingCount}
                    </Badge>
                  )}
                </TabsTrigger>
              )}
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profile" className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Profile Settings</CardTitle>
                      <CardDescription>Update your personal information</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="name">Display Name</Label>
                      <Input
                        id="name"
                        value={profileForm.full_name}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, full_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, email: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="skill">Skill Level</Label>
                      <Select
                        value={profileForm.skill_level}
                        onValueChange={(value) =>
                          setProfileForm({ ...profileForm, skill_level: value as SkillLevel })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="beginner">Beginner</SelectItem>
                          <SelectItem value="intermediate">Intermediate</SelectItem>
                          <SelectItem value="advanced">Advanced</SelectItem>
                          <SelectItem value="professional">Professional</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Notifications Tab */}
            <TabsContent value="notifications" className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Bell className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Notification Preferences</CardTitle>
                      <CardDescription>Control how you receive notifications</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Match Reminders</p>
                      <p className="text-sm text-muted-foreground">
                        Get notified 15 minutes before your matches
                      </p>
                    </div>
                    <Switch
                      checked={notifications.matchReminders}
                      onCheckedChange={(checked) =>
                        setNotifications({ ...notifications, matchReminders: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Live Score Updates</p>
                      <p className="text-sm text-muted-foreground">
                        Real-time updates for ongoing matches
                      </p>
                    </div>
                    <Switch
                      checked={notifications.scoreUpdates}
                      onCheckedChange={(checked) =>
                        setNotifications({ ...notifications, scoreUpdates: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Tournament Updates</p>
                      <p className="text-sm text-muted-foreground">
                        News and changes to tournaments you're in
                      </p>
                    </div>
                    <Switch
                      checked={notifications.tournamentUpdates}
                      onCheckedChange={(checked) =>
                        setNotifications({ ...notifications, tournamentUpdates: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Email Notifications</p>
                      <p className="text-sm text-muted-foreground">
                        Receive notifications via email
                      </p>
                    </div>
                    <Switch
                      checked={notifications.emailNotifications}
                      onCheckedChange={(checked) =>
                        setNotifications({ ...notifications, emailNotifications: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Push Notifications</p>
                      <p className="text-sm text-muted-foreground">
                        Browser push notifications
                      </p>
                    </div>
                    <Switch
                      checked={notifications.pushNotifications}
                      onCheckedChange={(checked) =>
                        setNotifications({ ...notifications, pushNotifications: checked })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Preferences Tab */}
            <TabsContent value="preferences" className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <SettingsIcon className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Tournament Defaults</CardTitle>
                      <CardDescription>Default settings for new tournaments</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>Points per Set</Label>
                      <Select
                        value={defaults.pointsPerSet}
                        onValueChange={(value) =>
                          setDefaults({ ...defaults, pointsPerSet: value as "11" | "21" })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="11">11 Points</SelectItem>
                          <SelectItem value="21">21 Points</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Sets per Match</Label>
                      <Select
                        value={defaults.setsPerMatch}
                        onValueChange={(value) =>
                          setDefaults({ ...defaults, setsPerMatch: value as "3" | "5" | "7" })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="3">Best of 3</SelectItem>
                          <SelectItem value="5">Best of 5</SelectItem>
                          <SelectItem value="7">Best of 7</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Default Type</Label>
                      <Select
                        value={defaults.defaultTournamentType}
                        onValueChange={(value) =>
                          setDefaults({
                            ...defaults,
                            defaultTournamentType: value as "singles" | "doubles" | "teams",
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="singles">Singles</SelectItem>
                          <SelectItem value="doubles">Doubles</SelectItem>
                          <SelectItem value="teams">Teams</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Keyboard className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Scoring Preferences</CardTitle>
                      <CardDescription>Customize your scoring experience</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Keyboard Shortcuts</p>
                      <p className="text-sm text-muted-foreground">
                        Use keyboard shortcuts for faster scoring
                      </p>
                    </div>
                    <Switch
                      checked={shortcuts.enableKeyboardShortcuts}
                      onCheckedChange={(checked) =>
                        setShortcuts({ ...shortcuts, enableKeyboardShortcuts: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Sound Effects</p>
                      <p className="text-sm text-muted-foreground">
                        Play sounds for points and set completions
                      </p>
                    </div>
                    <Switch
                      checked={shortcuts.soundEffects}
                      onCheckedChange={(checked) =>
                        setShortcuts({ ...shortcuts, soundEffects: checked })
                      }
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Haptic Feedback</p>
                      <p className="text-sm text-muted-foreground">
                        Vibration on mobile devices
                      </p>
                    </div>
                    <Switch
                      checked={shortcuts.vibration}
                      onCheckedChange={(checked) =>
                        setShortcuts({ ...shortcuts, vibration: checked })
                      }
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Palette className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Appearance</CardTitle>
                      <CardDescription>Customize the look and feel</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Theme</p>
                      <p className="text-sm text-muted-foreground">Choose your preferred theme</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant={appearance.theme === "light" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setAppearance({ ...appearance, theme: "light" })}
                      >
                        <Sun className="h-4 w-4 mr-1" />
                        Light
                      </Button>
                      <Button
                        variant={appearance.theme === "dark" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setAppearance({ ...appearance, theme: "dark" })}
                      >
                        <Moon className="h-4 w-4 mr-1" />
                        Dark
                      </Button>
                      <Button
                        variant={appearance.theme === "system" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setAppearance({ ...appearance, theme: "system" })}
                      >
                        System
                      </Button>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Compact Mode</p>
                      <p className="text-sm text-muted-foreground">
                        Reduce spacing for more content
                      </p>
                    </div>
                    <Switch
                      checked={appearance.compactMode}
                      onCheckedChange={(checked) =>
                        setAppearance({ ...appearance, compactMode: checked })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Account Tab */}
            <TabsContent value="account" className="space-y-6">
              {!isOrganizer && !isMasterOrganizer && <OrganizerAccessRequestCard />}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Shield className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Account Security</CardTitle>
                      <CardDescription>
                        Manage password, MFA, and security settings via Clerk
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Authentication &amp; Security</p>
                      <p className="text-sm text-muted-foreground">
                        Manage your password, connected accounts, and two-factor authentication
                      </p>
                    </div>
                    <Button variant="outline" onClick={() => openUserProfile()}>
                      Manage Clerk Account
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Download className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle>Data Management</CardTitle>
                      <CardDescription>Export or delete your data</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Export Data</p>
                      <p className="text-sm text-muted-foreground">
                        Download all your tournament and match data
                      </p>
                    </div>
                    <Button variant="outline" onClick={handleExportData}>
                      <Download className="mr-2 h-4 w-4" />
                      Export
                    </Button>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-destructive">Delete Account</p>
                      <p className="text-sm text-muted-foreground">
                        Permanently delete your account and all data
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete your
                            account and remove all your data from our servers.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground"
                            onClick={() => deleteAccount.mutate()}
                          >
                            Delete Account
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Master Organizer Approvals Tab */}
            {isMasterOrganizer && (
              <TabsContent value="approvals" className="space-y-6">
                <OrganizerApprovalsPanel />
              </TabsContent>
            )}
          </Tabs>
        )}

        {/* Save Button */}
        {activeTab !== "approvals" && (
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={updateSettings.isPending || isLoading}>
              {updateSettings.isPending ? (
                <>Saving...</>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
