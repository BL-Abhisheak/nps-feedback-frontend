import { Navigate, Route, Routes } from 'react-router-dom'
import { ADMIN_SECTION_PLACEHOLDERS } from '../config/navigation'
import { useAuth } from '../hooks/useAuth'
import { usePermissions } from '../hooks/usePermissions'
import { MainLayout } from '../layouts/MainLayout'
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage'
import { SignInPage } from '../pages/auth/SignInPage'
import { SectionPlaceholderPage } from '../pages/common/SectionPlaceholderPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { CompareWavesPage } from '../pages/compare/CompareWavesPage'
import { CreateSurveyFormPage } from '../pages/forms/CreateSurveyFormPage'
import { SurveyFormBuilderPage } from '../pages/forms/SurveyFormBuilderPage'
import { SurveyFormDetailPage } from '../pages/forms/SurveyFormDetailPage' 
import { SurveyFormsPage } from '../pages/forms/SurveyFormsPage'
import { WaveDetailPage } from '../pages/waves/WaveDetailPage'
import QuestionBanksPage from '../pages/question-banks/QuestionBanksPage'
import { ReportsPage } from '../pages/reports/ReportsPage'
import { LearnerFormPage } from '../pages/respond/LearnerFormPage'
import { MasterDataPage } from '../pages/master-data/MasterDataPage'
import { UsersPage } from '../pages/users/UsersPage'
import { ROLES } from '../utils/permissions'
import { ProtectedRoute } from './ProtectedRoute'

/**
 * Application route table using nested routes and MainLayout Outlet.
 */
export function AppRoutes() {
  const { isAuthenticated, isInitializing } = useAuth()
  const { defaultRoute } = usePermissions()

  const sessionLoader = (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100svh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--color-text-secondary)',
        fontSize: '14px',
      }}
    >
      Restoring session...
    </div>
  )

  return (
    <Routes>
      <Route
        path="/signin"
        element={
          isInitializing ? (
            sessionLoader
          ) : isAuthenticated ? (
            <Navigate to={defaultRoute} replace />
          ) : (
            <SignInPage />
          )
        }
      />
      <Route
        path="/forgot-password"
        element={
          isInitializing ? (
            sessionLoader
          ) : isAuthenticated ? (
            <Navigate to={defaultRoute} replace />
          ) : (
            <ForgotPasswordPage />
          )
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route index element={<Navigate to={defaultRoute} replace />} />
          <Route
            element={
              <ProtectedRoute allowedRoles={[ROLES.SURVEY_ADMIN, ROLES.COE_ADMIN]} />
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/survey-forms" element={<SurveyFormsPage />} />
            <Route path="/survey-forms/create" element={<CreateSurveyFormPage />} />
            <Route path="/survey-forms/:formId" element={<SurveyFormDetailPage />} />
            <Route path="/survey-forms/:formId/builder" element={<SurveyFormBuilderPage />} />
            <Route path="/survey-forms/:formId/waves/:waveId" element={<WaveDetailPage />} />
            <Route path="/compare-waves" element={<CompareWavesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/question-banks" element={<QuestionBanksPage />} />
            <Route path="/respond" element={<LearnerFormPage />} />
            <Route path="/master-data" element={<MasterDataPage />} />
            <Route
              path="/question-bank"
              element={<Navigate to="/question-banks" replace />}
            />
            {ADMIN_SECTION_PLACEHOLDERS.map((section) => (
              <Route
                key={section.id}
                path={section.path}
                element={<SectionPlaceholderPage section={section} />}
              />
            ))}
          </Route>
          <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
        </Route>
      </Route>

      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? defaultRoute : '/signin'} replace />}
      />
    </Routes>
  )
}
