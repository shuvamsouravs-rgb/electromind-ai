import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { BuildAndLearnPage } from './pages/BuildAndLearnPage';
import { LearnElectronicsPage } from './pages/LearnElectronicsPage';
import { CircuitDesignerPage } from './pages/CircuitDesignerPage';
import { CircuitCalculatorPage } from './pages/CircuitCalculatorPage';
import { CircuitSimulatorPage } from './pages/CircuitSimulatorPage';
import { WaveformStudioPage } from './pages/WaveformStudioPage';
import { FilterDesignPage } from './pages/FilterDesignPage';
import { TutorPage } from './pages/TutorPage';
import { SavedProjectsPage } from './pages/SavedProjectsPage';
import { LabReportPage } from './pages/LabReportPage';
import { ProfilePage } from './pages/ProfilePage';
import { AboutPage } from './pages/AboutPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/build-and-learn" element={<BuildAndLearnPage />} />
          <Route path="/learn" element={<LearnElectronicsPage />} />
          <Route path="/designer" element={<CircuitDesignerPage />} />
          <Route path="/calculator" element={<CircuitCalculatorPage />} />
          <Route path="/simulator" element={<CircuitSimulatorPage />} />
          <Route path="/waveforms" element={<WaveformStudioPage />} />
          <Route path="/filters" element={<FilterDesignPage />} />
          <Route path="/tutor" element={<TutorPage />} />
          <Route path="/projects" element={<SavedProjectsPage />} />
          <Route path="/reports" element={<LabReportPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
