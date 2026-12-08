import { Navigate, Route, Routes } from 'react-router-dom'
import { ADMIN_SECTION_PLACEHOLDERS } from '../config/navigation'
import { useAuth } from '../hooks/useAuth'
import { MainLayout } from '../layouts/MainLayout'
import { SignInPage } from '../pages/auth/SignInPage'
import { SectionPlaceholderPage } from '../pages/common/SectionPlaceholderPage'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { CreateSurveyFormPage } from '../pages/forms/CreateSurveyFormPage'
import { SurveyFormsPage } from '../pages/forms/SurveyFormsPage'
import QuestionBanksPage from '../pages/question-banks/QuestionBanksPage'
import { ProtectedRoute } from './ProtectedRoute'

/**
 * Application route table using nested routes and MainLayout Outlet.
 */
export function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route
        path="/signin"
        element={
          isAuthenticated ? (
            <Navigate to="/question-banks" replace />
          ) : (
            <SignInPage />
          )
        }
      />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/survey-forms" element={<SurveyFormsPage />} />
          <Route path="/survey-forms/create" element={<CreateSurveyFormPage />} />
          <Route path="/question-banks" element={<QuestionBanksPage />} />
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
      </Route>

      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/' : '/signin'} replace />}
      />
    </Routes>
  )
}
