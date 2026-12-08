import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '../components/layout/AdminLayout'
import { ADMIN_SECTION_PLACEHOLDERS } from '../config/navigation'
import { useAuth } from '../hooks/useAuth'
import { SignInPage } from '../pages/auth/SignInPage'
import { SectionPlaceholderPage } from '../pages/common/SectionPlaceholderPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { CreateSurveyFormPage } from '../pages/forms/CreateSurveyFormPage'
import { SurveyFormsPage } from '../pages/forms/SurveyFormsPage'
import { ProtectedRoute } from './ProtectedRoute'

/**
 * Application route table.
 */
export function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route
        path="/signin"
        element={
          isAuthenticated ? <Navigate to="/" replace /> : <SignInPage />
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/survey-forms" element={<SurveyFormsPage />} />
        <Route path="/survey-forms/create" element={<CreateSurveyFormPage />} />
        {ADMIN_SECTION_PLACEHOLDERS.map((section) => (
          <Route
            key={section.id}
            path={section.path}
            element={<SectionPlaceholderPage section={section} />}
          />
        ))}
      </Route>
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/' : '/signin'} replace />}
      />
    </Routes>
  )
}
