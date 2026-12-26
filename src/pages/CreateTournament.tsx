import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ArrowLeft, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useCreateTournament, useTournaments } from "@/hooks/useTournaments";

// Schema with comprehensive validation matching database triggers
const tournamentSchema = z.object({
  name: z.string()
    .min(3, "Tournament name must be at least 3 characters")
    .max(100, "Tournament name must be less than 100 characters")
    .trim()
    .refine((val) => val.length >= 3, "Tournament name must be at least 3 characters after trimming"),
  type: z.enum(["singles", "doubles", "teams"], {
    error: "Please select a tournament type",
  }),
  pointsPerSet: z.enum(["11", "21"], {
    error: "Please select points per set",
  }),
  numberOfSets: z.enum(["3", "5", "7"], {
    error: "Please select number of sets",
  }),
  maxParticipants: z.string()
    .optional()
    .refine((val) => {
      if (!val || val === "") return true;
      const num = parseInt(val, 10);
      return !isNaN(num) && num >= 2 && num <= 256;
    }, "Participants must be between 2 and 256"),
  startDate: z.string()
    .min(1, "Start date is required")
    .refine((val) => {
      const date = new Date(val);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return date >= today;
    }, "Start date cannot be in the past"),
  endDate: z.string()
    .min(1, "End date is required"),
  description: z.string()
    .max(1000, "Description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
}).refine((data) => {
  if (data.startDate && data.endDate) {
    return new Date(data.endDate) >= new Date(data.startDate);
  }
  return true;
}, {
  message: "End date must be on or after start date",
  path: ["endDate"],
});

type TournamentFormData = z.infer<typeof tournamentSchema>;

export default function CreateTournament() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const createTournament = useCreateTournament();
  const { data: tournaments = [], isLoading: tournamentsLoading, isError } = useTournaments();
  const primaryTournament = tournaments.find((tournament) =>
    ["active", "draft"].includes(tournament.status)
  );

  const form = useForm<TournamentFormData>({
    resolver: zodResolver(tournamentSchema),
    defaultValues: {
      name: "",
      type: "singles",
      pointsPerSet: "11",
      numberOfSets: "5",
      maxParticipants: "",
      startDate: "",
      endDate: "",
      description: "",
    },
  });

  const onSubmit = async (data: TournamentFormData) => {
    try {
      const created = await createTournament.mutateAsync({
        name: data.name,
        type: data.type,
        status: "draft",
        points_per_set: Number(data.pointsPerSet) as 11 | 21,
        number_of_sets: Number(data.numberOfSets) as 3 | 5 | 7,
        max_participants: data.maxParticipants ? parseInt(data.maxParticipants, 10) : 16,
        start_date: data.startDate,
        end_date: data.endDate,
      });
      navigate(`/tournaments/${created.id}`);
    } catch {
      // Handled by useCreateTournament onError toast
    }
  };

  if (tournamentsLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl space-y-4">
          <Card>
            <CardContent className="space-y-3 py-8">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-full" />
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  if (isError) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardContent className="space-y-4 py-8">
              <h1 className="text-xl font-semibold">Couldn’t check your tournament workspace</h1>
              <p className="text-sm text-muted-foreground">
                Try again before creating another tournament.
              </p>
              <Button asChild variant="outline">
                <Link to="/tournaments">Return to workspace</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  if (primaryTournament) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle>Finish your primary tournament first</CardTitle>
              <CardDescription>
                Keep one active workspace at a time. Complete this event to move it to the archive,
                then set up the next one.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link to={`/tournaments/${primaryTournament.id}`}>
                  Continue {primaryTournament.name}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/tournaments">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Create Tournament</h1>
            <p className="text-muted-foreground">
              Set up a new table tennis tournament
            </p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Trophy className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Tournament Details</CardTitle>
                    <CardDescription>
                      Enter the basic information for your tournament
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Tournament Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tournament Name *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Summer Championship 2024"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Tournament Type */}
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tournament Type *</FormLabel>
                      <FormControl>
                        <RadioGroup
                          value={field.value}
                          onValueChange={field.onChange}
                          className="grid grid-cols-3 gap-4"
                        >
                          <div>
                            <RadioGroupItem value="singles" id="singles" className="peer sr-only" />
                            <label
                              htmlFor="singles"
                              className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                            >
                              <span className="font-semibold">Singles</span>
                              <span className="text-xs text-muted-foreground">1 vs 1</span>
                            </label>
                          </div>
                          <div>
                            <RadioGroupItem value="doubles" id="doubles" className="peer sr-only" />
                            <label
                              htmlFor="doubles"
                              className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                            >
                              <span className="font-semibold">Doubles</span>
                              <span className="text-xs text-muted-foreground">2 vs 2</span>
                            </label>
                          </div>
                          <div>
                            <RadioGroupItem value="teams" id="teams" className="peer sr-only" />
                            <label
                              htmlFor="teams"
                              className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                            >
                              <span className="font-semibold">Teams</span>
                              <span className="text-xs text-muted-foreground">3-5 players</span>
                            </label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Scoring Configuration */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="pointsPerSet"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Points per Set</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="11">11 Points</SelectItem>
                            <SelectItem value="21">21 Points</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="numberOfSets"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Number of Sets</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="3">Best of 3</SelectItem>
                            <SelectItem value="5">Best of 5</SelectItem>
                            <SelectItem value="7">Best of 7</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Dates */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Date *</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Date *</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Max Participants */}
                <FormField
                  control={form.control}
                  name="maxParticipants"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Maximum Participants</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="e.g., 32"
                          min={2}
                          max={256}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>Between 2 and 256 participants</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Add any additional details about the tournament..."
                          rows={4}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>Optional, max 1000 characters</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Actions */}
                <div className="flex gap-3 pt-4">
                  <Button type="button" variant="outline" asChild className="flex-1">
                    <Link to="/tournaments">Cancel</Link>
                  </Button>
                  <Button type="submit" className="flex-1" disabled={createTournament.isPending}>
                    {createTournament.isPending ? "Creating..." : "Create Tournament"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </Form>
      </div>
    </MainLayout>
  );
}
