import { LoginCard } from "./login-card";

interface LoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedParams = await searchParams;
  const rawError = resolvedParams.error;
  const initialError = Array.isArray(rawError) ? rawError[0] : rawError;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <LoginCard initialError={initialError} />
    </main>
  );
}
