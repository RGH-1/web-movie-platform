import { lazy } from "react";
import { Link, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

import Register from "./pages/Register";
import Login from "./pages/Login";
import PasswordPage from "./pages/PasswordPage";
import ProfilePage from "./pages/ProfilePage";
import MovieDiscovery from "./pages/MovieDiscovery";
import BrowseGateProvider from "./components/movie/BrowseGateProvider";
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

import AppShell from "./layouts/AppShell";
import HomePage from "./pages/HomePage";

const AdminUsersPage = lazy(() => import("./pages/AdminUsersPage.jsx"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage.jsx"));
const AdminMoviesPage = lazy(() => import("./pages/AdminMoviesPage.jsx"));
const AdminReviewsPage = lazy(() => import("./pages/AdminReviewsPage.jsx"));
const NearbyCinemasPage = lazy(() => import("./pages/NearbyCinemasPage.jsx"));
const WatchRoomPage = lazy(() => import("./pages/WatchRoomPage.jsx"));

const DevelopmentDiagnostics = import.meta.env.DEV ? lazy(() => import("./pages/DevelopmentDiagnostics.jsx")) : null;
function App() {
    return (
        <Routes>
            <Route element={<BrowseGateProvider><AppShell /></BrowseGateProvider>}>
                <Route path="/" element={<HomePage />} />
                {DevelopmentDiagnostics && <Route path="/dev/diagnostics" element={<DevelopmentDiagnostics />} />}
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/movies" element={<MovieDiscovery />} />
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
