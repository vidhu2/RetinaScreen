import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { useUpdateProfile } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { User as UserIcon, Mail, Shield, Save, Loader2 } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const profileSchema = z.object({
  name: z.string().min(2, "Name is required"),
  specialty: z.string().optional(),
});

export default function DashboardProfile() {
  const { user, login, token } = useAuth();
  const { toast } = useToast();
  const updateMutation = useUpdateProfile();

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || "",
      specialty: user?.specialty || "",
    },
  });

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    updateMutation.mutate(
      { data },
      {
        onSuccess: (updatedUser) => {
          if (token) {
            login(token, updatedUser);
          }
          toast({ title: "Profile updated successfully" });
        },
        onError: () => {
          toast({ title: "Failed to update profile", variant: "destructive" });
        }
      }
    );
  };

  if (!user) return null;

  const initials = user.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-8">User Profile</h1>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Avatar Sidebar */}
        <div className="w-full md:w-64 flex flex-col items-center space-y-4">
          <Avatar className="h-32 w-32 border-4 border-white shadow-lg">
            <AvatarFallback className="text-4xl bg-primary text-primary-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="text-center">
            <h2 className="text-xl font-bold">{user.name}</h2>
            <p className="text-slate-500 text-sm">{user.specialty || "Medical Professional"}</p>
          </div>
          <Badge variant="outline" className="mt-2 bg-slate-100 text-slate-700">
            <Shield className="w-3 h-3 mr-1" /> Clinician Account
          </Badge>
        </div>

        {/* Profile Form */}
        <div className="flex-1">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Update your contact details and professional info.</CardDescription>
            </CardHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Email Address</Label>
                    <div className="flex">
                      <div className="bg-slate-100 border border-r-0 border-input rounded-l-md px-3 flex items-center justify-center text-slate-500">
                        <Mail className="h-4 w-4" />
                      </div>
                      <Input 
                        value={user.email} 
                        disabled 
                        className="rounded-l-none bg-slate-50 text-slate-500" 
                      />
                    </div>
                    <p className="text-[0.8rem] text-slate-500">Email cannot be changed.</p>
                  </div>

                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <div className="flex">
                          <div className="bg-slate-50 border border-r-0 border-input rounded-l-md px-3 flex items-center justify-center text-slate-500">
                            <UserIcon className="h-4 w-4" />
                          </div>
                          <FormControl>
                            <Input placeholder="Dr. Jane Doe" className="rounded-l-none" {...field} />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="specialty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Medical Specialty</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Ophthalmologist, Hematologist" {...field} />
                        </FormControl>
                        <FormDescription>
                          This appears on PDF reports generated by you.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
                <CardFooter className="flex justify-end border-t pt-6 bg-slate-50/50 rounded-b-lg">
                  <Button type="submit" disabled={updateMutation.isPending || !form.formState.isDirty} className="gap-2">
                    {updateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Changes
                  </Button>
                </CardFooter>
              </form>
            </Form>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Simple Badge component for local use since we didn't import it
function Badge({ children, variant = "default", className = "" }: { children: React.ReactNode, variant?: string, className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${className}`}>
      {children}
    </span>
  );
}
