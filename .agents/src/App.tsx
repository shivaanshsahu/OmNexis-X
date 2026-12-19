import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { DataSourceProvider } from './context/DataSourceContext';
import { ToastProvider } from './context/ToastContext';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

// Public Pages (6)
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ComplaintDetailsPage } from './pages/ComplaintDetailsPage';
import { StatisticsPage } from './pages/StatisticsPage';

// Citizen Dashboard (8 views including ComplaintDetailsPage)
import { CitizenOverviewPage } from './dashboards/citizen/CitizenOverviewPage';
import { SubmitComplaintPage } from './dashboards/citizen/SubmitComplaintPage';
import { MyComplaintsPage } from './dashboards/citizen/MyComplaintsPage';
import { TrackComplaintPage } from './dashboards/citizen/TrackComplaintPage';
import { CitizenNotificationsPage } from './dashboards/citizen/CitizenNotificationsPage';
import { DisputeResolutionPage } from './dashboards/citizen/DisputeResolutionPage';
import { CitizenSettingsPage } from './dashboards/citizen/CitizenSettingsPage';

// Department Dashboard (8 views including ComplaintDetailsPage)
import { DepartmentOverviewPage } from './dashboards/department/DepartmentOverviewPage';
import { AssignedComplaintsPage } from './dashboards/department/AssignedComplaintsPage';
import { UpdateProgressPage } from './dashboards/department/UpdateProgressPage';
import { UploadEvidencePage } from './dashboards/department/UploadEvidencePage';
import { PendingVerificationPage } from './dashboards/department/PendingVerificationPage';
import { DepartmentPerformancePage } from './dashboards/department/DepartmentPerformancePage';
import { DepartmentNotificationsPage } from './dashboards/department/DepartmentNotificationsPage';

// Admin Dashboard (13 views + ComplaintDetailsPage)
import { AdminCommandCentrePage } from './dashboards/admin/AdminCommandCentrePage';
import { AllComplaintsPage } from './dashboards/admin/AllComplaintsPage';
import { AgentActivityPage } from './dashboards/admin/AgentActivityPage';
import { DepartmentManagementPage } from './dashboards/admin/DepartmentManagementPage';
import { ComplaintRoutingPage } from './dashboards/admin/ComplaintRoutingPage';
import { EvidenceVerificationPage } from './dashboards/admin/EvidenceVerificationPage';
import { DisputedComplaintsPage } from './dashboards/admin/DisputedComplaintsPage';
import { EscalatedComplaintsPage } from './dashboards/admin/EscalatedComplaintsPage';
import { GeographicMapPage } from './dashboards/admin/GeographicMapPage';
import { AnalyticsReportsPage } from './dashboards/admin/AnalyticsReportsPage';
import { AuditLogsPage } from './dashboards/admin/AuditLogsPage';
import { UserManagementPage } from './dashboards/admin/UserManagementPage';
import { SystemSettingsPage } from './dashboards/admin/SystemSettingsPage';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <DataSourceProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/how-it-works" element={<HowItWorksPage />} />
                  <Route
                    path="/architecture"
                    element={
                      <ProtectedRoute allowedRoles={['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']}>
                        <ArchitecturePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<Navigate to="/login" replace />} />
                </Route>

                {/* Citizen Portal */}
                <Route
                  path="/citizen"
                  element={
                    <ProtectedRoute allowedRoles={['CITIZEN']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<CitizenOverviewPage />} />
                  <Route path="submit" element={<SubmitComplaintPage />} />
                  <Route path="complaints" element={<MyComplaintsPage />} />
                  <Route path="complaints/:id" element={<ComplaintDetailsPage />} />
                  <Route path="track" element={<TrackComplaintPage />} />
                  <Route path="track/:id" element={<TrackComplaintPage />} />
                  <Route path="notifications" element={<CitizenNotificationsPage />} />
                  <Route path="disputes" element={<DisputeResolutionPage />} />
                  <Route path="settings" element={<CitizenSettingsPage />} />
                </Route>

                {/* Department Portal */}
                <Route
                  path="/department"
                  element={
                    <ProtectedRoute allowedRoles={['DEPARTMENT_OFFICIAL']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DepartmentOverviewPage />} />
                  <Route path="complaints" element={<AssignedComplaintsPage />} />
                  <Route path="complaints/:id" element={<ComplaintDetailsPage />} />
                  <Route path="progress" element={<UpdateProgressPage />} />
                  <Route path="progress/:id" element={<UpdateProgressPage />} />
                  <Route path="evidence" element={<UploadEvidencePage />} />
                  <Route path="evidence/:id" element={<UploadEvidencePage />} />
                  <Route path="verification" element={<PendingVerificationPage />} />
                  <Route path="performance" element={<DepartmentPerformancePage />} />
                  <Route path="statistics" element={<StatisticsPage scope="department" />} />
                  <Route path="notifications" element={<DepartmentNotificationsPage />} />
                </Route>

                {/* Admin Command Centre */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['ADMINISTRATOR']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminCommandCentrePage />} />
                  <Route path="complaints" element={<AllComplaintsPage />} />
                  <Route path="complaints/:id" element={<ComplaintDetailsPage />} />
                  <Route path="agents" element={<AgentActivityPage />} />
                  <Route path="departments" element={<DepartmentManagementPage />} />
                  <Route path="routing" element={<ComplaintRoutingPage />} />
                  <Route path="verification" element={<EvidenceVerificationPage />} />
                  <Route path="disputes" element={<DisputedComplaintsPage />} />
                  <Route path="escalations" element={<EscalatedComplaintsPage />} />
                  <Route path="map" element={<GeographicMapPage />} />
                  <Route path="analytics" element={<AnalyticsReportsPage />} />
                  <Route path="statistics" element={<StatisticsPage scope="admin" />} />
                  <Route path="audit-logs" element={<AuditLogsPage />} />
                  <Route path="users" element={<UserManagementPage />} />
                  <Route path="settings" element={<SystemSettingsPage />} />
                </Route>

                <Route path="/dashboard" element={<Navigate to="/login" replace />} />
                <Route element={<PublicLayout />}>
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </DataSourceProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
