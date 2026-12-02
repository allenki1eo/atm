"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { AtWorkMark } from "@/components/layout/atwork-mark";

const loginSchema = z.object({
  identifier: z.string().min(3, "Ingiza barua pepe au nambari ya simu"),
  password: z.string().min(4, "PIN/Password inahitajika"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const result = await signIn("credentials", {
        email: data.identifier,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        toast({
          title: "Imeshindwa kuingia",
          description: "Barua pepe/simu au nywila si sahihi. Jaribu tena.",
          variant: "destructive",
        });
      } else {
        // The middleware will redirect employees to /me automatically
        router.push("/");
        router.refresh();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 self-center">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <AtWorkMark className="size-5" />
          </div>
          <div className="leading-tight">
            <h1 className="text-lg font-semibold">AtWork</h1>
            <p className="text-xs text-muted-foreground">Mahudhurio na Mishahara</p>
          </div>
        </div>

        <Card>
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-xl">Karibu tena</CardTitle>
            <CardDescription>
              Ingia kwenye akaunti yako ili kuendelea
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="identifier">Barua Pepe / Nambari ya Simu</Label>
                <Input
                  id="identifier"
                  type="text"
                  placeholder="+255712345678 au you@example.com"
                  autoComplete="username"
                  {...register("identifier")}
                />
                {errors.identifier && (
                  <p className="text-xs text-destructive">{errors.identifier.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Nywila / PIN</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Inaingiza...
                  </>
                ) : (
                  "Ingia"
                )}
              </Button>
            </form>

            {/* Demo credentials */}
            <div className="mt-4 rounded-lg bg-muted/50 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-2">Jinsi ya kuingia:</p>
              <div className="space-y-1 text-xs text-muted-foreground">
                {/* <p><span className="font-medium">Admin:</span> admin@trusttrack.com / admin123</p>
                <p><span className="font-medium">Supervisor:</span> supervisor@trusttrack.com / supervisor123</p>
                <p><span className="font-medium">HR:</span> hr@trusttrack.com / hr123</p> */}
                <p><span className="font-medium">Mfanyakazi:</span> nambari ya simu / PIN iliyotumwa</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
