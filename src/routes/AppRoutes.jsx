import { Navigate, Route, Routes } from 'react-router-dom'
import { ADMIN_SECTION_PLACEHOLDERS } from '../config/navigation'
import { useAuth } from '../hooks/useAuth'
import { MainLayout } from '../layouts/MainLayout'
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage'
import { SignInPage } from '../pages/auth/SignInPage'
import { SectionPlaceholderPage } from '../pages/common/SectionPlaceholderPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { CreateSurveyFormPage } from '../pages/forms/CreateSurveyFormPage'
import { SurveyFormDetailPage } from '../pages/forms/SurveyFormDetailPage' 
import { SurveyFormsPage } from '../pages/forms/SurveyFormsPage'
import QuestionBanksPage from '../pages/question-banks/QuestionBanksPage'
import { UsersPage } from '../pages/users/UsersPage'
import { ROLES } from '../utils/permissions'
import { ProtectedRoute } from './ProtectedRoute'

/**
 * Application route table using nested routes and MainLayout Outlet.
 */
export function AppRoutes() {
  const { isAuthenticated, isInitializing } = useAuth()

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
            <Navigate to="/dashboard" replace />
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
            <Navigate to="/dashboard" replace />
          ) : (
            <ForgotPasswordPage />
          )
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/survey-forms" element={<SurveyFormsPage />} />
          <Route path="/survey-forms/create" element={<CreateSurveyFormPage />} />
          <Route path="/survey-forms/:formId" element={<SurveyFormDetailPage />} />
          <Route path="/question-banks" element={<QuestionBanksPage />} />
          <Route
            path="/question-bank"
            element={<Navigate to="/question-banks" replace />}
          />
          <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          {ADMIN_SECTION_PLACEHOLDERS.map((section) => (
            <Route
              key={section.id}
              path={section.path}
              element={<SectionPlaceholderPage section={section} />}
            />
          ))}
        </Route>
      </Route>

      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/signin'} replace />}
      />
    </Routes>
  )
}
