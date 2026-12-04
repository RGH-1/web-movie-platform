import { Component } from 'react';

export default class AppErrorBoundary extends Component {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (!this.state.failed) return this.props.children;

        return (
            <main className="container py-5">
                <h1 className="h2">Something went wrong.</h1>
                <p>Reload the page to try again.</p>
                <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
            </main>
        );
    }
}
