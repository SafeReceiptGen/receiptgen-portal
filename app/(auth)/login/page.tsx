import Login from "./login-form";

/** Maps Better Auth's OAuth error codes to fixed copy. */
function oauthErrorMessage(error: string | string[] | undefined) {
  if (!error) return null;
  if (error === "account_not_linked") {
    return "This email is already registered. Sign in with your email and password, or reset your password if you've forgotten it.";
  }
  return "We couldn't sign you in with Google. Please try again.";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; error?: string | string[] }>;
}) {
  const { reset, error } = await searchParams;

  return (
    <Login
      passwordUpdated={reset === "success"}
      initialError={oauthErrorMessage(error)}
    />
  );
}
