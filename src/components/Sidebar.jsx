
import './Sidebar.css'

const navigationGroups = [
  {
    title: 'RUN',
    items: [
      { label: 'Dashboard', icon: '▦' },
      { label: 'Survey forms', icon: '➤' },
    ],
  },
  {
    title: 'ANALYSE',
    items: [
      { label: 'Reports', icon: '▥' },
      { label: 'Compare waves', icon: '☷' },
    ],
  },
  {
    title: 'SET UP',
    items: [
      { label: 'Question banks', icon: '▤' },
    ],
  },
  {
    title: 'LEARNER',
    items: [
      { label: 'Learner form', icon: '▣' },
    ],
  },
  {
    title: 'DATA',
    items: [
      { label: 'Master data', icon: '▤' },
      { label: 'Prototype notes', icon: '⚠' },
    ],
  },
]

function Sidebar() {
  return (
    <aside className="sidebar">

      <div className="sidebar-brand">
        <div className="brand-logo">NPS</div>

        <div className="brand-info">
          <h2>NPS Studio</h2>
          <span>prototype v1</span>
        </div>
      </div>

      <nav className="sidebar-navigation">

        {navigationGroups.map((group) => (
          <div className="navigation-group" key={group.title}>

            <p className="navigation-heading">
              {group.title}
            </p>

            {group.items.map((item) => (
              <button
                type="button"
                key={item.label}
                className={`navigation-item ${
                  item.label === 'Question banks' ? 'active' : ''
                }`}
              >
                <span className="navigation-icon">
                  {item.icon}
                </span>

                <span>{item.label}</span>
              </button>
            ))}

          </div>
        ))}

      </nav>

      <div className="sidebar-footer">
        <strong>Sunita Rao</strong>
        <span>Super Admin</span>

        <button type="button" className="sign-out-button">
          Sign out
        </button>
      </div>

    </aside>
  )
}

export default Sidebar
