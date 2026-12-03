import AuthPosters from '../components/AuthPosters';
import { useState } from "react";
import InlineNotice from '../components/ui/InlineNotice';
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import SocialLoginButtons from "../components/SocialLoginButtons";
import { getBrowseDestination } from "../components/movie/browseDestination";

// Validate login fields before calling Laravel.
function validateForm(form) {
    const errors = {};

    const email = form.email.trim();
    const password = form.password;

    // Email validation
    if (!email) {
        errors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = "Enter a valid email address.";
    } else if (email.length > 255) {
        errors.email = "Email cannot exceed 255 characters.";
    }

    // Password validation
    if (!password) {
        errors.password = "Password is required.";
    } else if (
        new TextEncoder().encode(password).length > 72 ||
        password.includes("\0")
    ) {
        errors.password =
            "Password must be at most 72 bytes and contain no NUL characters.";
    }

    return errors;
}

const oauthErrorMessages = {
    cancelled: "Social login was cancelled. Please try again.",
    account_exists:
        "An account with this email already exists. Please use its existing login method.",
    account_conflict:
        "This account could not be created because of a conflict. Please try again.",
    provider_unavailable: "This login provider is currently unavailable.",
    provider_failed:
        "Authentication with the provider failed. Please try again.",
    invalid_state:
        "Your login session expired or was invalid. Please try again.",
    invalid_identity: "We could not verify your social account identity.",
    email_required:
        "Your social account did not provide a required email address.",
    invalid_email: "Your social account provided an invalid email address.",
    email_unverified:
        "Your Google email address must be verified before you can register.",
    account_unavailable: "Your linked account is currently unavailable.",
};

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from;
    const listReturnTo = /^\/lists\/(?:public|[1-9][0-9]{0,18})$/.test(from?.pathname)
        ? `${from.pathname}${from.search ?? ""}`
        : undefined;
    const [showPassword, setShowPassword] = useState(false);
    const [form, setForm] = useState({
        email: "",
        password: "",
    });

    const { signIn } = useAuth();
    const [errors, setErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [loading, setLoading] = useState(false);

    const oauthError = new URLSearchParams(location.search).get("oauth_error");

    const oauthErrorMessage = oauthError
        ? Object.hasOwn(oauthErrorMessages, oauthError)
            ? oauthErrorMessages[oauthError]
            : "Social login failed. Please try again."
        : "";

    const displayedError = generalError || oauthErrorMessage;

    // Update the field the user is typing into.
    function handleChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));

        setErrors((previous) => ({
            ...previous,
            [name]: undefined,
        }));

        setGeneralError("");
        if (oauthError) {
            const params = new URLSearchParams(location.search);
            params.delete("oauth_error");

            navigate(
                {
                    pathname: location.pathname,
                    search: params.toString() ? `?${params.toString()}` : "",
                },
                {
                    replace: true,
                    state: location.state,
                },
            );
        }
    }

    // Handle the form submission.
    async function handleSubmit(event) {
        event.preventDefault();

        if (loading) return;

        setGeneralError("");

        const validationErrors = validateForm(form);
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        setLoading(true);

        try {
            const user = await signIn(
                form.email.trim().toLowerCase(),
                form.password,
            );

            // Build the original URL, including query parameters
            const destination =
                typeof from?.pathname === "string" &&
                from.pathname.startsWith("/") &&
                !from.pathname.startsWith("//") &&
                from.pathname !== "/login"
                    ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
                    : "/";

            // Redirect to the original page, or the homepage
            navigate(destination, {
                replace: true,
                state: {
                    browseWatchlist: getBrowseDestination(from)?.watchlistTmdbId,
                    loginSuccess: `Welcome back, ${user.name}!`,
                },
            });
        } catch (error) {
            const status = error.response?.status;

            if (status === 422 && error.response?.data?.errors) {
                const serverErrors = error.response.data.errors;

                const formattedErrors = Object.fromEntries(
                    Object.entries(serverErrors)
                        .filter(([field]) =>
                            ["email", "password"].includes(field),
                        )
                        .map(([field, messages]) => [
                            field,
                            Array.isArray(messages)
                                ? messages[0]
                                : String(messages),
                        ]),
                );

                setErrors(formattedErrors);
                setGeneralError("Please correct the highlighted fields.");
            } else if (status === 401) {
                setGeneralError("Invalid email or password.");
            } else if (status === 409) {
                setGeneralError("You are already signed in.");
            } else if (status === 419) {
                setGeneralError(
                    "Your security session expired. Please try again.",
                );
            } else if (status === 429) {
                setGeneralError(
                    "Too many login attempts. Please wait before trying again.",
                );
            } else {
                setGeneralError("Unable to log in. Please try again later.");
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="container py-4 py-md-5 mp-auth">
            <div className="mp-auth__layout">
                <div className="mp-auth__form">
                    <div className="mp-auth__panel">
                        <div className="mp-auth__panel-body">
                            <h1 className="fs-2 mb-2">Welcome back</h1>

                            <p className="text-body-secondary mb-4">
                                Log in to your movie discovery account.
                            </p>

                            {location.state?.passwordSuccess && <InlineNotice tone="success" role="status">{location.state.passwordSuccess}</InlineNotice>}

                            {displayedError && (
                                <InlineNotice
                                    tone="danger"
                                    role="alert"
                                >
                                    {displayedError}
                                </InlineNotice>
                            )}

                            <form onSubmit={handleSubmit} noValidate>
                                <div className="mb-3 text-start">
                                    <label
                                        htmlFor="login-email"
                                        className="form-label"
                                    >
                                        Email address
                                    </label>

                                    <input
                                        id="login-email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        className={`form-control ${errors.email ? "is-invalid" : ""}`}
                                        value={form.email}
                                        onChange={handleChange}
                                        disabled={loading}
                                    />

                                    {errors.email && (
                                        <div className="invalid-feedback">
                                            {errors.email}
                                        </div>
                                    )}
                                </div>

                                <div className="mb-4 text-start">
                                    <div className="d-flex flex-wrap justify-content-between gap-2">
                                        <label htmlFor="login-password" className="form-label">Password</label>
                                        <Link to="/forgot-password">Forgot password?</Link>
                                    </div>
                                    <div className="input-group">
                                    <input
                                        id="login-password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        className={`form-control ${errors.password ? "is-invalid" : ""}`}
                                        value={form.password}
                                        onChange={handleChange}
                                        disabled={loading}
                                    />

                                        <button type="button" className="btn btn-outline-secondary"
                                            aria-controls="login-password" aria-pressed={showPassword}
                                            onClick={() => setShowPassword((shown) => !shown)}>
                                            {showPassword ? 'Hide' : 'Show'} password
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <div className="invalid-feedback d-block">
                                            {errors.password}
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    className="btn btn-primary w-100"
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <span
                                                className="spinner-border spinner-border-sm me-2"
                                                aria-hidden="true"
                                            />
                                            Logging in...
                                        </>
                                    ) : (
                                        "Log in"
                                    )}
                                </button>
                            </form>

                            <SocialLoginButtons returnTo={listReturnTo} browseFrom={getBrowseDestination(from)} />

                            <p className="text-center mt-4 mb-0">
                                Don't have an account?{" "}
                                <Link to="/register" state={from ? { from } : undefined}>Sign up</Link>
                            </p>
                        </div>
                    </div>
                </div>
                <AuthPosters />
            </div>
        </main>
    );
}

export default Login;
