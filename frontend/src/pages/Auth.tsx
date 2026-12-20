import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getStoredUsername, loginUser, registerUser } from "../api";

interface AuthProps {
  mode: "login" | "register";
}

/**
 * Login and Register share one page shell. Both talk to the real Django
 * auth endpoints; there is no demo fallback here, so a failed request
 * shows a plain error and never pretends the user is signed in.
 */
export default function Auth({ mode }: AuthProps) {
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const storedUsername = getStoredUsername();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Username and password are required.");
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match. Type the same password twice.");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await registerUser({
          username: cleanUsername,
          email: email.trim(),
          password,
        });
        try {
          await loginUser(cleanUsername, password);
        } catch {
          setNotice(
            "Account created, but automatic login did not work. " +
              "Please log in with your new username and password.",
          );
          navigate("/login");
          return;
        }
      } else {
        await loginUser(cleanUsername, password);
      }
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section auth-section">
      <div className="section-head">
        <div>
          <p className="eyebrow">{isRegister ? "Create account" : "Welcome back"}</p>
          <h1>{isRegister ? "Register" : "Login"}</h1>
          <p className="muted">
            {isRegister
              ? "Make an account to sign in to SplitFair. Groups still use display names for members in this demo."
              : "Sign in with the username and password you registered with."}
          </p>
        </div>
      </div>

      {storedUsername && (
        <p className="notice notice-success auth-notice">
          You are already signed in as {storedUsername}. Use Logout in the
          header if you want to switch accounts.
        </p>
      )}
      {notice && <p className="notice notice-success auth-notice">{notice}</p>}

      <form className="form-card auth-card" onSubmit={handleSubmit}>
        <label>
          Username
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        {isRegister && (
          <label>
            Email <span className="field-hint">(optional)</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
          />
        </label>
        {isRegister && (
          <label>
            Confirm password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
        )}
        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" type="submit" disabled={submitting}>
          {submitting
            ? isRegister
              ? "Creating account..."
              : "Signing in..."
            : isRegister
              ? "Create account"
              : "Login"}
        </button>
        <p className="muted auth-switch">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Login</Link>
            </>
          ) : (
            <>
              New to SplitFair? <Link to="/register">Register</Link>
            </>
          )}
        </p>
      </form>
    </section>
  );
}
