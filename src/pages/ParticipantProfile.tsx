import { useState } from 'react';
import { MainLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ArrowLeft, Edit, Mail, Phone, Trophy, User } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useParticipantWithMatches, useUpdateParticipant } from '@/hooks/useParticipants';
import { AnalyticsFilters, useParticipantAnalytics } from '@/hooks/usePlayerAnalytics';
import { PlayerAnalyticsDashboard } from '@/components/player/PlayerAnalyticsDashboard';
import { useAuth } from '@/contexts/AuthContext';
import { SkillLevel } from '@/types/database';

export default function ParticipantProfile() {
  const { id } = useParams();
  const { isOrganizer } = useAuth();
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const { data: analytics, isLoading: analyticsLoading } = useParticipantAnalytics(id, filters);
  const { data: participant, isLoading: detailLoading } = useParticipantWithMatches(id);
  const updateParticipant = useUpdateParticipant();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSkill, setEditSkill] = useState<SkillLevel>('beginner');

  const openEditModal = () => {
    if (!participant) return;
    setEditName(participant.name);
    setEditPhone(participant.phone || '');
    setEditSkill(participant.skill_level);
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!participant) return;
    await updateParticipant.mutateAsync({
      id: participant.id,
      updates: {
        name: editName,
        phone: editPhone || null,
        skill_level: editSkill,
      },
    });
    setEditOpen(false);
  };

  if (analyticsLoading || detailLoading) {
    return (
      <MainLayout>
        <div className="space-y-6">
          <Skeleton className="h-36 w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </MainLayout>
    );
  }

  if (!analytics || !participant) {
    return (
      <MainLayout>
        <div className="text-center py-12 space-y-4">
          <User className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Participant not found</h2>
          <Button asChild variant="outline">
            <Link to="/participants">Back to Participants</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" asChild className="gap-1.5">
            <Link to="/leaderboards">
              <ArrowLeft className="h-4 w-4" />
              Back to Standings
            </Link>
          </Button>
          {(participant.email || participant.phone) && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              {participant.email && (
                <span className="flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {participant.email}
                </span>
              )}
              {participant.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  {participant.phone}
                </span>
              )}
            </div>
          )}
        </div>

        <PlayerAnalyticsDashboard
          data={analytics}
          filters={filters}
          onFiltersChange={setFilters}
          mode="authenticated"
          headerActions={
            isOrganizer ? (
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" onClick={openEditModal}>
                    <Edit className="mr-2 h-4 w-4" />
                    Edit Profile
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Participant</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-2">
                      <Label>Full Name</Label>
                      <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Skill Level</Label>
                      <Select
                        value={editSkill}
                        onValueChange={(v) => setEditSkill(v as SkillLevel)}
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
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setEditOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSaveEdit} disabled={updateParticipant.isPending}>
                      Save
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : undefined
          }
        />

        {participant.tournaments.length > 0 && (
          <Card>
            <CardContent className="pt-5 space-y-2">
              <p className="text-sm font-semibold mb-2">Tournaments Played</p>
              {participant.tournaments.map((tournament) => (
                <Link
                  key={tournament.id}
                  to={`/tournaments/${tournament.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Trophy className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-medium text-sm">{tournament.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {tournament.registrationStatus}
                      </p>
                    </div>
                  </div>
                  <Badge variant={tournament.status === 'active' ? 'default' : 'secondary'}>
                    {tournament.status}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
