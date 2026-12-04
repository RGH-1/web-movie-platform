
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ToastProvider from './components/ui/ToastProvider.jsx';
import WelcomeToast from './components/ui/WelcomeToast.jsx';

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

import './styles/tokens.css';
import './styles/bootstrap-bridge.css';
import './styles/base.css';
import './styles/components/app-shell.css';
import './styles/components/confirm-dialog.css';
import './styles/components/toast.css';
import './styles/components/feedback.css';
import './styles/components/poster.css';
import './styles/components/sign-in-gate.css';
import './styles/components/discover.css';
import './styles/components/stub.css';
import './styles/components/home.css';
import './styles/components/title.css';
import './styles/components/reviews.css';
import './styles/components/personal.css';
import './styles/components/together.css';
import './styles/components/utility.css';
import AppErrorBoundary from './components/AppErrorBoundary';
import App from './App.jsx';


createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <AuthProvider>
                <ToastProvider>
                    <WelcomeToast />
                    <AppErrorBoundary><App /></AppErrorBoundary>
                </ToastProvider>
            </AuthProvider>
        </BrowserRouter>
    </StrictMode>
);
