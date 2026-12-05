"use client";

import * as React from "react";
import { AlertTriangle, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

interface LoginCardProps {
  initialError?: string;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "Authentication failed. Please try signing in with Google again.",
  access_denied:
    "Access was denied. Please grant permission to continue with Google.",
};

function resolveErrorMessage(errorCode?: string): string | null {
  if (!errorCode) {
    return null;
  }
  return (
    ERROR_MESSAGES[errorCode] ??
    `Sign-in failed (${errorCode}). Please try again.`
  );
}

export function LoginCard({ initialError }: LoginCardProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [clientError, setClientError] = React.useState<string | null>(null);

  const errorMessage = clientError ?? resolveErrorMessage(initialError);

  async function handleGoogleSignIn(): Promise<void> {
    setIsLoading(true);
    setClientError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setClientError(error.message);
        setIsLoading(false);
      }
    } catch (err) {
      setClientError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while starting Google sign-in."
      );
      setIsLoading(false);
    }
  }

  return (
    <Card className="nb-card w-full max-w-md overflow-hidden border-2 border-[#0F172A] shadow-[4px_4px_0px_#0F172A]">
      <div className="h-3 w-full border-b-2 border-[#0F172A] bg-[#38BDF8]" />

      <CardHeader className="space-y-4 pt-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-md border-2 border-[#0F172A] bg-[#38BDF8] shadow-[2px_2px_0px_#0F172A]">
            <FileText className="h-6 w-6 text-[#0F172A]" strokeWidth={2.5} />
          </div>
          <div>
            <span className="inline-block rounded border-2 border-[#0F172A] bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Workspace
            </span>
            <CardTitle className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
              ScribeCore
            </CardTitle>
          </div>
        </div>

        <CardDescription className="text-sm font-medium text-[#334155]">
          Collaborative rich-text documents with real-time comments, version
          history, and crisp exports.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pb-6">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border-2 border-[#0F172A] bg-[#FEE2E2] p-3 text-sm font-medium text-[#991B1B] shadow-[2px_2px_0px_#0F172A]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{errorMessage}</span>
          </div>
        )}

        <Button
          type="button"
          variant="primary"
          size="lg"
          onClick={() => void handleGoogleSignIn()}
          disabled={isLoading}
          className="w-full justify-center bg-[#38BDF8] font-bold text-[#0F172A] hover:bg-[#0284C7] hover:text-white"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to Google...</span>
            </>
          ) : (
            <>
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z" />
              </svg>
              <span>Continue with Google</span>
            </>
          )}
        </Button>

        <p className="text-center text-xs text-[#64748B]">
          Sign in with your Google account to access your documents and shared
          workspaces.
        </p>
      </CardContent>
    </Card>
  );
}
