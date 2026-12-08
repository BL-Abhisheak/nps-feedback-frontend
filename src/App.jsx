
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
  )
}

export default App
