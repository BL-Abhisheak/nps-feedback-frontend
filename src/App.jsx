<<<<<<< HEAD

import Sidebar from './components/Sidebar'
import QuestionBanksPage from './pages/question-banks/QuestionBanksPage'
import './App.css'

function App() {
  return (
    <div className="app-layout">
      <Sidebar />

      <div className="app-main-content">
        <QuestionBanksPage />
      </div>
    </div>
=======
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { AppRoutes } from './routes/AppRoutes'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
>>>>>>> dev
  )
}

export default App
