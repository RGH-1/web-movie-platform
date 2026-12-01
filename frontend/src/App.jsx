import { lazy } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";

import ApiHealthCheck from "./components/ApiHealthCheck";
import TmdbIntegrationTest from "./components/TmdbIntegrationTest";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import ProfileCompletionNotice from "./components/ProfileCompletionNotice";

import Register from "./pages/Register";
import Login from "./pages/Login";
import PasswordPage from "./pages/PasswordPage";
import ProfilePage from "./pages/ProfilePage";
import MovieDiscovery from "./pages/MovieDiscovery";
import MovieDetailNavigation from "./pages/MovieDetailNavigation";
import MyMoviesPage from "./pages/MyMoviesPage";
import MyListsPage from "./pages/MyListsPage";
import ListDetailsPage from "./pages/ListDetailsPage";
import PublicListsPage from "./pages/PublicListsPage";
import PublicProfilePage from "./pages/PublicProfilePage";
import FollowingFeedPage from "./pages/FollowingFeedPage";
import MyMovieNightsPage from "./pages/MyMovieNightsPage";
import MovieNightDetailsPage from "./pages/MovieNightDetailsPage";
import RecommendationsPage from "./pages/RecommendationsPage";
import UserRelationshipListPage from "./pages/UserRelationshipListPage";

import { useAuth } from "./hooks/useAuth";
import AppShell from "./layouts/AppShell";

const AdminUsersPage = lazy(() => import("./pages/AdminUsersPage.jsx"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage.jsx"));
const AdminMoviesPage = lazy(() => import("./pages/AdminMoviesPage.jsx"));
const AdminReviewsPage = lazy(() => import("./pages/AdminReviewsPage.jsx"));
const NearbyCinemasPage = lazy(() => import("./pages/NearbyCinemasPage.jsx"));
const WatchRoomPage = lazy(() => import("./pages/WatchRoomPage.jsx"));

// Development homepage
function Home() {
    const location = useLocation();
    const { user, isAuthenticated, profileCompletion } = useAuth();

    const successMessage =
        location.state?.registrationSuccess || location.state?.loginSuccess;

    return (
        <main className="container py-5">
            <h1>Movie Platform</h1>
            <p className="mb-4">Development Environment</p>

            {successMessage && (
                <div className="alert alert-success" role="status">
                    {successMessage}
                </div>
            )}

            {isAuthenticated && (
                <ProfileCompletionNotice completion={profileCompletion} />
            )}

            <div className="d-flex justify-content-center gap-2 mb-4 flex-wrap">
                <Link to="/movies" className="btn btn-outline-primary">
                    Discover Movies
                </Link>

                {isAuthenticated && (
                    <>
                        <Link to="/feed" className="btn btn-outline-primary">
                            Following feed
                        </Link>
                        <Link
                            to="/recommendations"
                            className="btn btn-outline-primary"
                        >
                            Recommendations
                        </Link>
                        <Link to="/cinemas/nearby" className="btn btn-outline-primary">
                            Nearby cinemas
                        </Link>
                        <Link
                            to="/my-lists"
                            className="btn btn-outline-primary"
                        >
                            My Lists
                        </Link>
                        <Link
                            to="/lists/public"
                            className="btn btn-outline-primary"
                        >
                            Public movie lists
                        </Link>
                        <Link to="/my-movies" className="btn btn-primary">
                            My Movies
                        </Link>
                        <Link
                            to="/movie-nights"
                            className="btn btn-outline-primary"
                        >
                            My Movie Nights
                        </Link>
                        {user?.can_access_admin === true && (
                            <>
                                <Link
                                    to="/admin/dashboard"
                                    className="btn btn-outline-primary"
                                >
                                    Admin dashboard
                                </Link>
                                <Link
                                    to="/admin/users"
                                    className="btn btn-outline-primary"
                                >
                                    User management
                                </Link>
                                <Link
                                    to="/admin/movies"
                                    className="btn btn-outline-primary"
                                >
                                    Movie management
                                </Link>
                                <Link
                                    to="/admin/reviews"
                                    className="btn btn-outline-primary"
                                >
                                    Review moderation
                                </Link>
                            </>
                        )}
                    </>
                )}
            </div>

            <ApiHealthCheck />
            <TmdbIntegrationTest />
        </main>
    );
}

function App() {
    return (
        <Routes>
            <Route element={<AppShell />}>
                <Route path="/" element={<Home />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route
                    path="/forgot-password"
                    element={<PasswordPage mode="forgot" />}
                />
                <Route
                    path="/reset-password"
                    element={<PasswordPage mode="reset" />}
                />
                <Route path="/users/:userId" element={<PublicProfilePage />} />
                <Route
                    path="/users/:userId/followers"
                    element={<UserRelationshipListPage relationship="followers" />}
                />
                <Route
                    path="/users/:userId/following"
                    element={<UserRelationshipListPage relationship="following" />}
                />

                <Route element={<ProtectedRoute />}>
                    <Route path="/feed" element={<FollowingFeedPage />} />
                    <Route element={<AdminRoute />}>
                        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                        <Route path="/admin/users" element={<AdminUsersPage />} />
                        <Route path="/admin/movies" element={<AdminMoviesPage />} />
                        <Route
                            path="/admin/reviews"
                            element={<AdminReviewsPage />}
                        />
                    </Route>
                    <Route
                        path="/recommendations"
                        element={<RecommendationsPage />}
                    />
                    <Route path="/cinemas/nearby" element={<NearbyCinemasPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route
                        path="/account/password"
                        element={<PasswordPage mode="change" />}
                    />
                    <Route path="/movies" element={<MovieDiscovery />} />
                    <Route
                        path="/movies/:tmdbId"
                        element={<MovieDetailNavigation />}
                    />
                    <Route path="/my-movies" element={<MyMoviesPage />} />
                    <Route path="/movie-nights" element={<MyMovieNightsPage />} />
                    <Route
                        path="/movie-nights/:nightId"
                        element={<MovieNightDetailsPage />}
                    />
                    <Route path="/movie-nights/:nightId/watch-room" element={<WatchRoomPage />} />
                    <Route path="/my-lists" element={<MyListsPage />} />
                    <Route path="/lists/public" element={<PublicListsPage />} />
                    <Route path="/lists/:listId" element={<ListDetailsPage />} />
                    <Route
                        path="/movies/local/:movieId"
                        element={<MovieDetailNavigation />}
                    />
                </Route>

                <Route
                    path="*"
                    element={
                        <main className="container py-5">
                            <h1 className="fs-2">Page not found</h1>
                            <Link to="/">Go home</Link>
                        </main>
                    }
                />
            </Route>
        </Routes>
    );
}

export default App;
