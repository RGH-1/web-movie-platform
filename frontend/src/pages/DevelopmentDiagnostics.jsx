import ApiHealthCheck from '../components/ApiHealthCheck';
import TmdbIntegrationTest from '../components/TmdbIntegrationTest';

export default function DevelopmentDiagnostics() {
    return (
        <main className="mp-shell__wrap py-4">
            <h1>Development diagnostics</h1>
            <ApiHealthCheck />
            <TmdbIntegrationTest />
        </main>
    );
}
