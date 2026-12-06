import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import { ArrowLeft, User } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCreateParticipant } from "@/hooks/useParticipants";

const participantSchema = z.object({
  name: z.string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .trim()
    .refine((val) => val.length >= 2, "Name must be at least 2 characters after trimming"),
  email: z.string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .trim()
    .toLowerCase(),
  phone: z.string()
    .max(20, "Phone number must be less than 20 characters")
    .regex(/^[0-9\s\-\(\)\+]*$/, "Phone number contains invalid characters")
    .optional()
    .or(z.literal("")),
  skillLevel: z.enum(["beginner", "intermediate", "advanced", "professional"], {
    required_error: "Please select a skill level",
  }),
  preferredCategories: z.array(z.enum(["singles", "doubles", "teams"]))
    .min(1, "Please select at least one category"),
});

type ParticipantFormData = z.infer<typeof participantSchema>;

const categoryOptions = [
  { id: "singles", label: "Singles (1 vs 1)" },
  { id: "doubles", label: "Doubles (2 vs 2)" },
  { id: "teams", label: "Teams (3-5 players)" },
] as const;

export default function AddParticipant() {
  const navigate = useNavigate();
  const createParticipant = useCreateParticipant();

  const form = useForm<ParticipantFormData>({
    resolver: zodResolver(participantSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      skillLevel: undefined,
      preferredCategories: [],
    },
  });

  const onSubmit = async (data: ParticipantFormData) => {
    try {
      await createParticipant.mutateAsync({
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        avatar_url: null,
        skill_level: data.skillLevel,
        preferred_categories: data.preferredCategories,
      });
      navigate("/participants");
    } catch {
      // Handled by useCreateParticipant onError toast
    }
  };

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/participants">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Add Participant</h1>
            <p className="text-muted-foreground">
              Register a new player to the database
            </p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Participant Information</CardTitle>
                    <CardDescription>
                      Enter the player's details
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., John Smith" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Email */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="e.g., john@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Phone */}
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="e.g., +1 234-567-8900" {...field} />
                      </FormControl>
                      <FormDescription>Optional</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Skill Level */}
                <FormField
                  control={form.control}
                  name="skillLevel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Skill Level *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select skill level" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="beginner">Beginner</SelectItem>
                          <SelectItem value="intermediate">Intermediate</SelectItem>
                          <SelectItem value="advanced">Advanced</SelectItem>
                          <SelectItem value="professional">Professional</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Preferred Categories */}
                <FormField
                  control={form.control}
                  name="preferredCategories"
                  render={() => (
                    <FormItem>
                      <FormLabel>Preferred Categories *</FormLabel>
                      <FormDescription>
                        Select the tournament types this player prefers
                      </FormDescription>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        {categoryOptions.map((category) => (
                          <FormField
                            key={category.id}
                            control={form.control}
                            name="preferredCategories"
                            render={({ field }) => (
                              <FormItem
                                key={category.id}
                                className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4"
                              >
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(category.id)}
                                    onCheckedChange={(checked) => {
                                      return checked
                                        ? field.onChange([...field.value, category.id])
                                        : field.onChange(
                                            field.value?.filter(
                                              (value) => value !== category.id
                                            )
                                          );
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal cursor-pointer">
                                  {category.label}
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Actions */}
                <div className="flex gap-3 pt-4">
                  <Button type="button" variant="outline" asChild className="flex-1">
                    <Link to="/participants">Cancel</Link>
                  </Button>
                  <Button type="submit" className="flex-1" disabled={createParticipant.isPending}>
                    {createParticipant.isPending ? "Adding..." : "Add Participant"}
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
